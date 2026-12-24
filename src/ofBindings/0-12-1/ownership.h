#pragma once
#include "../../libs/choc/javascript/choc_javascript_QuickJS.h"
#include <functional>
#include <memory>
#include <string>

namespace ofxChocOwnership {

// Called when JavaScript drops the last reference to an owned native object.
using Release = std::function<void(const std::string& kind, int id)>;

namespace js = choc::javascript::quickjs;

/// A QuickJS context that ties native objects to JavaScript lifetimes.
///
/// QuickJS as bundled with CHOC has no FinalizationRegistry, so this adds the
/// global `_ofxChoc_own(kind, id)`. It returns an opaque token whose finalizer
/// releases the native object. A wrapper class keeps the token in a private field.
/// QuickJS counts references, so temporaries are released immediately.
struct Context : js::QuickJSContext {
    explicit Context(Release r) : release(std::move(r)) {
        js::JS_NewClassID(&classId());
        js::JSClassDef definition {};
        definition.class_name = "ofxChocOwner";
        definition.finalizer = finalize;
        js::JS_NewClass(runtime, classId(), &definition);
        js::JS_SetClassProto(context, classId(), js::JS_NewObject(context));

        auto global = js::JS_GetGlobalObject(context);
        js::JS_SetPropertyStr(context, global, "_ofxChoc_own",
                              js::JS_NewCFunction(context, own, "_ofxChoc_own", 2));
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
        auto* self = static_cast<Context*>(static_cast<js::QuickJSContext*>(js::JS_GetContextOpaque(ctx)));
        auto token = std::make_unique<Token>(Token { self, kind, id });
        js::JS_FreeCString(ctx, kind);

        auto object = js::JS_NewObjectClass(ctx, static_cast<int>(classId()));
        if (!js::JS_IsException(object)) js::JS_SetOpaque(object, token.release());
        return object;
    }
};

inline choc::javascript::Context createContext(Release release) {
    return choc::javascript::Context(std::make_unique<Context>(std::move(release)));
}

} // namespace ofxChocOwnership
