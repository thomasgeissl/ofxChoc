#pragma once
#include "../../libs/choc/javascript/choc_javascript_QuickJS.h"
#include <cstring>
#include <functional>
#include <memory>
#include <string>

namespace ofxChocOwnership {

// Called when JavaScript drops the last reference to an owned native object.
using Release = std::function<void(const std::string& kind, int id)>;

// Finds the memory that scripts may copy through typed arrays.
struct Bytes { uint8_t* data = nullptr; size_t size = 0; };
using Access = std::function<Bytes(const std::string& kind, int id)>;

namespace js = choc::javascript::quickjs;

/// A QuickJS context that ties native objects to JavaScript lifetimes.
///
/// QuickJS as bundled with CHOC has no FinalizationRegistry, so this adds the
/// global `_ofxChoc_own(kind, id)`. It returns an opaque token whose finalizer
/// releases the native object. A wrapper class keeps the token in a private field.
/// QuickJS counts references, so temporaries are released immediately.
///
/// CHOC converts arrays one element at a time. For large data there are also
/// `_ofxChoc_read(kind, id)`, which copies native memory to an ArrayBuffer, and
/// `_ofxChoc_write(kind, id, buffer, offset, size)`, which copies it back.
///
/// CHOC also cuts strings at NUL characters. `_ofxChoc_decode(kind, id)` turns native
/// UTF-8 into a string, and `_ofxChoc_encode(text)` turns a string into an ArrayBuffer.
struct Context : js::QuickJSContext {
    Context(Release r, Access a) : release(std::move(r)), access(std::move(a)) {
        js::JS_NewClassID(&classId());
        js::JSClassDef definition {};
        definition.class_name = "ofxChocOwner";
        definition.finalizer = finalize;
        js::JS_NewClass(runtime, classId(), &definition);
        js::JS_SetClassProto(context, classId(), js::JS_NewObject(context));

        auto global = js::JS_GetGlobalObject(context);
        js::JS_SetPropertyStr(context, global, "_ofxChoc_own",
                              js::JS_NewCFunction(context, own, "_ofxChoc_own", 2));
        js::JS_SetPropertyStr(context, global, "_ofxChoc_read",
                              js::JS_NewCFunction(context, read, "_ofxChoc_read", 2));
        js::JS_SetPropertyStr(context, global, "_ofxChoc_write",
                              js::JS_NewCFunction(context, write, "_ofxChoc_write", 5));
        js::JS_SetPropertyStr(context, global, "_ofxChoc_decode",
                              js::JS_NewCFunction(context, decode, "_ofxChoc_decode", 2));
        js::JS_SetPropertyStr(context, global, "_ofxChoc_encode",
                              js::JS_NewCFunction(context, encode, "_ofxChoc_encode", 1));
        js::JS_FreeValue(context, global);
    }

    // Run the remaining finalizers while `release` still exists.
    ~Context() override { freeContext(); }

private:
    struct Token {
        Context* owner;
        std::string kind;
        int id;
    };

    Release release;
    Access access;

    static Context* self(js::JSContext* ctx) {
        return static_cast<Context*>(static_cast<js::QuickJSContext*>(js::JS_GetContextOpaque(ctx)));
    }

    // Returns false with a pending JavaScript exception.
    static bool find(js::JSContext* ctx, js::JSValue* argv, Bytes& bytes) {
        int32_t id = 0;
        if (js::JS_ToInt32(ctx, &id, argv[1])) return false;
        const char* kind = js::JS_ToCString(ctx, argv[0]);
        if (!kind) return false;
        std::string error;
        try { bytes = self(ctx)->access(kind, id); } catch (const std::exception& e) { error = e.what(); }
        js::JS_FreeCString(ctx, kind);
        if (error.empty()) return true;
        js::JS_ThrowTypeError(ctx, "%s", error.c_str());
        return false;
    }

    static js::JSValue read(js::JSContext* ctx, js::JSValue, int argc, js::JSValue* argv) {
        Bytes bytes;
        if (argc != 2) return js::JS_ThrowTypeError(ctx, "Expected an object kind and id");
        if (!find(ctx, argv, bytes)) return js::JS_Throw(ctx, js::JS_GetException(ctx));
        static const uint8_t empty = 0;
        return js::JS_NewArrayBufferCopy(ctx, bytes.data ? bytes.data : &empty, bytes.size);
    }

    static js::JSValue decode(js::JSContext* ctx, js::JSValue, int argc, js::JSValue* argv) {
        Bytes bytes;
        if (argc != 2) return js::JS_ThrowTypeError(ctx, "Expected an object kind and id");
        if (!find(ctx, argv, bytes)) return js::JS_Throw(ctx, js::JS_GetException(ctx));
        // QuickJS replaces invalid bytes.
        return js::JS_NewStringLen(ctx, bytes.data ? reinterpret_cast<const char*>(bytes.data) : "", bytes.size);
    }

    static js::JSValue encode(js::JSContext* ctx, js::JSValue, int argc, js::JSValue* argv) {
        size_t size = 0;
        const char* text = argc == 1 ? js::JS_ToCStringLen(ctx, &size, argv[0]) : nullptr;
        if (!text) return argc == 1 ? js::JS_Throw(ctx, js::JS_GetException(ctx)) : js::JS_ThrowTypeError(ctx, "Expected a string");
        auto buffer = js::JS_NewArrayBufferCopy(ctx, reinterpret_cast<const uint8_t*>(text), size);
        js::JS_FreeCString(ctx, text);
        return buffer;
    }

    static js::JSValue write(js::JSContext* ctx, js::JSValue, int argc, js::JSValue* argv) {
        Bytes bytes;
        int64_t offset = 0, count = 0;
        size_t size = 0;
        if (argc != 5) return js::JS_ThrowTypeError(ctx, "Expected an object, buffer, offset and size");
        if (!find(ctx, argv, bytes) || js::JS_ToInt64(ctx, &offset, argv[3]) || js::JS_ToInt64(ctx, &count, argv[4]))
            return js::JS_Throw(ctx, js::JS_GetException(ctx));
        const uint8_t* source = js::JS_GetArrayBuffer(ctx, &size, argv[2]);
        if (!source && count > 0) return js::JS_Throw(ctx, js::JS_GetException(ctx));
        if (offset < 0 || count < 0 || size_t(count) != bytes.size || size_t(offset) > size || size_t(count) > size - size_t(offset))
            return js::JS_ThrowRangeError(ctx, "Buffer size does not match the native object");
        if (count > 0) std::memcpy(bytes.data, source + offset, size_t(count));
        return js::JS_NewInt32(ctx, 0);
    }

    static js::JSClassID& classId() {
        static js::JSClassID id = 0;
        return id;
    }

    static void finalize(js::JSRuntime*, js::JSValue value) {
        // Finalizers must not call into JavaScript or throw.
        std::unique_ptr<Token> token(static_cast<Token*>(js::JS_GetOpaque(value, classId())));
        if (!token) return;
        try { token->owner->release(token->kind, token->id); } catch (...) {}
    }

    static js::JSValue own(js::JSContext* ctx, js::JSValue, int argc, js::JSValue* argv) {
        int32_t id = 0;
        if (argc != 2 || js::JS_ToInt32(ctx, &id, argv[1]))
            return js::JS_ThrowTypeError(ctx, "Expected an object kind and id");
        const char* kind = js::JS_ToCString(ctx, argv[0]);
        if (!kind) return js::JS_ThrowTypeError(ctx, "Expected an object kind");
        auto token = std::make_unique<Token>(Token { self(ctx), kind, id });
        js::JS_FreeCString(ctx, kind);

        auto object = js::JS_NewObjectClass(ctx, static_cast<int>(classId()));
        if (!js::JS_IsException(object)) js::JS_SetOpaque(object, token.release());
        return object;
    }
};

inline choc::javascript::Context createContext(Release release, Access access) {
    return choc::javascript::Context(std::make_unique<Context>(std::move(release), std::move(access)));
}

} // namespace ofxChocOwnership
