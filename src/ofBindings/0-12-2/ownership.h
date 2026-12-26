#pragma once
#include "ofLog.h"
#include "../../libs/choc/javascript/choc_javascript_QuickJS.h"
#include "directCalls.h"
#include "modules.h"
#include <cstring>
#include <functional>
#include <memory>
#include <string>
#include <utility>
#include <vector>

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
///
/// CHOC never continues promises. This does so after each call from C++ to JavaScript,
/// and logs rejected promises that nothing handles.
///
/// `evaluateFile()` runs a sketch, which can import other files.
struct Context : ofxChocDirect::Engine {
    Context(Release r, Access a, ofxChocModules::Files& f) : release(std::move(r)), access(std::move(a)), files(f) {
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
        js::JS_SetHostPromiseRejectionTracker(runtime, trackRejection, this);
        js::JS_SetModuleLoaderFunc(runtime, resolveModule, loadModule, this);
    }

    // Run the remaining finalizers while `release` still exists.
    ~Context() override {
        for (auto& rejection : rejections) free(rejection);
        releasePrototypes();
        freeContext();
    }

    choc::value::Value evaluateExpression(const std::string& code) override {
        Call call(*this);
        return withPositions([&] { return QuickJSContext::evaluateExpression(code); });
    }

    void run(const std::string& code, choc::javascript::Context::ReadModuleContentFn* resolveModule,
             choc::javascript::Context::CompletionHandler handleResult) override {
        Call call(*this);
        withPositions([&] { QuickJSContext::run(code, resolveModule, std::move(handleResult)); });
        js::JS_SetModuleLoaderFunc(runtime, Context::resolveModule, loadModule, this); // CHOC may have removed it
    }

    choc::value::Value performCall() override {
        Call call(*this);
        return withPositions([&] { return QuickJSContext::performCall(); });
    }

    /// Runs a sketch as a script, or as a module if it imports or exports something.
    /// `epilogue` is added to modules, whose functions are not global. Sketches that need
    /// esbuild become one module.
    void evaluateFile(const std::string& name, const std::string& source, const std::string& epilogue) {
        Call call(*this);
        const auto bundle = files.bundle(source, epilogue);
        auto code = bundle ? compileModule(name, *bundle)
                           : js::JS_Eval(context, source.c_str(), source.size(), name.c_str(), JS_EVAL_TYPE_GLOBAL | JS_EVAL_FLAG_COMPILE_ONLY);
        if (!bundle && js::JS_IsException(code) && ofxChocModules::mayBeModule(source)) {
            js::JS_FreeValue(context, js::JS_GetException(context));
            code = compileModule(name, source + "\n" + epilogue);
        }
        if (!js::JS_IsException(code)) code = js::JS_EvalFunction(context, code);
        const bool failed = js::JS_IsException(code);
        js::JS_FreeValue(context, code);
        if (!failed) return;
        auto exception = js::JS_GetException(context);
        const auto message = describe(exception);
        js::JS_FreeValue(context, exception);
        throw choc::javascript::Error(message);
    }

private:
    struct Token {
        Context* owner;
        std::string kind;
        int id;
    };

    struct Rejection {
        js::JSValue promise, reason;
    };

    /// Continues promises after the outermost call, when no other JavaScript is running.
    struct Call {
        Context& owner;
        explicit Call(Context& c) : owner(c) { ++owner.depth; }
        Call(const Call&) = delete;
        ~Call() {
            // Still counted, because a promise can call C++ functions that call JavaScript.
            if (owner.depth == 1) owner.continuePromises();
            --owner.depth;
        }
    };

    Release release;
    Access access;
    ofxChocModules::Files& files;
    int depth = 0;
    std::vector<Rejection> rejections;

    /// Errors in bundles name the files of the user.
    template <typename Function>
    auto withPositions(Function&& function) -> decltype(function()) {
        try {
            return function();
        } catch (const choc::javascript::Error& e) {
            throw choc::javascript::Error(files.describe(e.what()));
        }
    }

    js::JSValue compileModule(const std::string& name, const std::string& source) {
        auto code = js::JS_Eval(context, source.c_str(), source.size(), name.c_str(), JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
        if (js::JS_IsException(code)) return code;
        auto meta = js::JS_GetImportMeta(context, static_cast<js::JSModuleDef*>(JS_VALUE_GET_PTR(code)));
        const auto set = [&](const char* key, const std::string& value) {
            js::JS_SetPropertyStr(context, meta, key, js::JS_NewStringLen(context, value.data(), value.size()));
        };
        if (ofxChocModules::Address::isAddress(name)) set("url", name);
        else {
            set("filename", name);
            set("dirname", std::filesystem::path(name).parent_path().generic_string());
        }
        js::JS_FreeValue(context, meta);
        return code;
    }

    /// The JS_Throw functions for errors cut long messages.
    static void throwError(js::JSContext* ctx, const std::string& message) {
        auto error = js::JS_NewError(ctx);
        js::JS_DefinePropertyValueStr(ctx, error, "message", js::JS_NewStringLen(ctx, message.data(), message.size()),
                                      JS_PROP_WRITABLE | JS_PROP_CONFIGURABLE);
        js::JS_Throw(ctx, error);
    }

    // QuickJS calls these from C, so they must not throw.
    static char* resolveModule(js::JSContext* ctx, const char* importer, const char* name, void* opaque) {
        try {
            return js::js_strdup(ctx, static_cast<Context*>(opaque)->files.resolve(importer, name).c_str());
        } catch (const std::exception& e) {
            throwError(ctx, e.what());
            return nullptr;
        }
    }

    static js::JSModuleDef* loadModule(js::JSContext* ctx, const char* name, void* opaque) {
        auto& self = *static_cast<Context*>(opaque);
        try {
            const auto source = self.files.read(name);
            if (!source) throw std::runtime_error(std::string("Cannot read module ") + name);
            auto code = self.compileModule(name, *source);
            if (js::JS_IsException(code)) return nullptr;
            self.files.accept(name, *source);
            auto* module = static_cast<js::JSModuleDef*>(JS_VALUE_GET_PTR(code));
            js::JS_FreeValue(ctx, code); // the context keeps it
            return module;
        } catch (const std::exception& e) {
            throwError(ctx, e.what());
            return nullptr;
        }
    }

    void continuePromises() {
        js::JSContext* source = nullptr;
        int result = 0;
        while ((result = js::JS_ExecutePendingJob(runtime, &source)) != 0) {
            if (result > 0) continue;
            auto exception = js::JS_GetException(source);
            ofLogError("ofJsRuntime") << describe(exception);
            js::JS_FreeValue(source, exception);
        }
        for (auto& rejection : std::exchange(rejections, {})) {
            ofLogError("ofJsRuntime") << "Unhandled promise rejection: " << describe(rejection.reason);
            free(rejection);
        }
    }

    void free(Rejection& rejection) {
        js::JS_FreeValue(context, rejection.promise);
        js::JS_FreeValue(context, rejection.reason);
    }

    static void trackRejection(js::JSContext* ctx, js::JSValue promise, js::JSValue reason, js::JS_BOOL handled, void* opaque) {
        auto& list = static_cast<Context*>(opaque)->rejections;
        if (!handled) {
            list.push_back({ js::JS_DupValue(ctx, promise), js::JS_DupValue(ctx, reason) });
            return;
        }
        for (auto it = list.begin(); it != list.end(); ++it) {
            if (JS_VALUE_GET_PTR(it->promise) != JS_VALUE_GET_PTR(promise)) continue;
            auto rejection = *it;
            list.erase(it);
            static_cast<Context*>(opaque)->free(rejection);
            return;
        }
    }

    std::string text(js::JSValue value) {
        size_t size = 0;
        const char* characters = js::JS_ToCStringLen(context, &size, value);
        if (!characters) {
            js::JS_FreeValue(context, js::JS_GetException(context));
            return "value without a text";
        }
        std::string result(characters, size);
        js::JS_FreeCString(context, characters);
        return result;
    }

    std::string describe(js::JSValue value) {
        auto result = text(value);
        if (!js::JS_IsError(context, value)) return result;
        auto stack = js::JS_GetPropertyStr(context, value, "stack");
        if (js::JS_IsString(stack)) result += "\n" + text(stack);
        js::JS_FreeValue(context, stack);
        return files.describe(result);
    }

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

/// `context` refers to the result, which owns it.
inline choc::javascript::Context createContext(Release release, Access access, ofxChocModules::Files& files, Context*& context) {
    auto result = std::make_unique<Context>(std::move(release), std::move(access), files);
    context = result.get();
    return choc::javascript::Context(std::move(result));
}

} // namespace ofxChocOwnership
