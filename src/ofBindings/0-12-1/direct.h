#pragma once
#include "ofMain.h"
#include "../../libs/choc/javascript/choc_javascript_QuickJS.h"
#include <cmath>
#include <initializer_list>
#include <string>
#include <type_traits>

// Functions that QuickJS calls without the values of CHOC, see "Direct functions" in tools/bindings/README.md.
namespace ofxChocDirect {

namespace js = choc::javascript::quickjs;

/// Keeps the names of properties, because creating them takes longer than reading a property.
struct Engine : js::QuickJSContext {
    const js::JSAtom x = name("x"), y = name("y"), z = name("z"), w = name("w"),
                     width = name("width"), height = name("height"),
                     r = name("r"), g = name("g"), b = name("b"), a = name("a");

    js::JSContext* get() const { return context; }
    static Engine& of(js::JSContext* ctx) {
        return *static_cast<Engine*>(static_cast<js::QuickJSContext*>(js::JS_GetContextOpaque(ctx)));
    }

private:
    js::JSAtom name(const char* text) const { return js::JS_NewAtom(context, text); } // the runtime frees them
};

/// A point that may have other properties, unlike `glm::vec2`.
struct Point {
    double x = 0, y = 0;
    operator ofVec2f() const { return ofVec2f(x, y); }
};

/// The arguments of a call. `read()` returns false if an argument has another type,
/// so that generated functions can try the next overload.
class Arguments {
public:
    int size;

    Arguments(js::JSContext* c, int count, js::JSValue* v) : size(count), ctx(c), values(v) {}

    /// Omits undefined arguments at the end.
    void trim() {
        while (size > 0 && js::JS_IsUndefined(values[size - 1])) --size;
    }

    /// Adds a number. Only for functions with few arguments.
    void push(double value) {
        if (size >= maximum) return;
        for (int i = 0; i < size; ++i) own[i] = values[i]; // borrowed
        own[size++] = js::JS_NewFloat64(ctx, value);
        values = own;
    }

    /// Replaces undefined and null.
    void replaceMissing(int i, double value) {
        if (!js::JS_IsUndefined(values[i]) && !js::JS_IsNull(values[i])) return;
        --size;
        push(value);
    }

    bool isNumber(int i) {
        double value;
        return read(i, value);
    }

    /// Replaces one point with its two to four coordinates.
    void spread() {
        double p[4];
        if (size != 1 || !coordinate(0, engine().x, p[0]) || !coordinate(0, engine().y, p[1])) return;
        const auto z = property(0, engine().z, p[2]), w = property(0, engine().w, p[3]);
        const auto valueOf = [&](State state, double value) { return state == Number ? js::JS_NewFloat64(ctx, value) : null(); };
        own[0] = js::JS_NewFloat64(ctx, p[0]);
        own[1] = js::JS_NewFloat64(ctx, p[1]);
        own[2] = valueOf(z, p[2]);
        own[3] = valueOf(w, p[3]);
        values = own;
        size = w != Missing ? 4 : z != Missing ? 3 : 2;
    }

    bool read(int i, double& result) { return number(values[i], result); }
    bool read(int i, float& result) {
        double value;
        if (!read(i, value)) return false;
        result = static_cast<float>(value);
        return true;
    }
    bool read(int i, int& result) {
        double value;
        if (!read(i, value) || value < -2147483648.0 || value > 2147483647.0) return false;
        result = static_cast<int>(value);
        return true;
    }
    bool read(int i, size_t& result) {
        double value;
        if (!read(i, value) || value != std::trunc(value) || value < 0 || value > 4294967295.0) return false;
        result = static_cast<size_t>(value);
        return true;
    }
    bool read(int i, bool& result) {
        if (!js::JS_IsBool(values[i])) return false;
        result = js::JS_ToBool(ctx, values[i]) != 0;
        return true;
    }
    /// Also accepts numbers.
    bool read(int i, std::string& result) {
        double value;
        if (!js::JS_IsString(values[i]) && !read(i, value)) return false;
        const char* text = js::JS_ToCString(ctx, values[i]);
        if (!text) return fail();
        result = text;
        js::JS_FreeCString(ctx, text);
        return true;
    }
    bool read(int i, Point& p) { return coordinate(i, engine().x, p.x) && coordinate(i, engine().y, p.y); }
    bool read(int i, glm::vec2& p) {
        double x, y, z;
        if (!coordinate(i, engine().x, x) || !coordinate(i, engine().y, y) || property(i, engine().z, z) != Missing) return false;
        p = glm::vec2(x, y);
        return true;
    }
    bool read(int i, glm::vec3& p) {
        double x, y, z;
        if (!coordinate(i, engine().x, x) || !coordinate(i, engine().y, y) || !coordinate(i, engine().z, z)) return false;
        p = glm::vec3(x, y, z);
        return true;
    }
    bool read(int i, ofRectangle& rectangle) {
        glm::vec2 p;
        double w, h;
        if (!read(i, p) || !coordinate(i, engine().width, w) || !coordinate(i, engine().height, h)) return false;
        rectangle.set(p.x, p.y, w, h);
        return true;
    }
    /// The channels go from 0 to 255.
    bool read(int i, ofColor& color) {
        double c[4];
        if (!coordinate(i, engine().r, c[0]) || !coordinate(i, engine().g, c[1]) || !coordinate(i, engine().b, c[2])) return false;
        const auto alpha = property(i, engine().a, c[3]);
        if (alpha == Missing || alpha == Null) c[3] = 255;
        else if (alpha != Number) return false;
        for (const double channel : c)
            if (channel < 0 || channel > 255) return false;
        color = ofColor(c[0], c[1], c[2], c[3]);
        return true;
    }
    template <typename Enum>
    bool read(int i, Enum& result, std::initializer_list<int> allowed) {
        double value;
        if (!read(i, value)) return false;
        for (const int item : allowed) {
            if (value != item) continue;
            result = static_cast<Enum>(item);
            return true;
        }
        return false;
    }

    template <typename Result>
    js::JSValue result(Result value) const {
        if constexpr (std::is_same_v<Result, bool>) return js::JS_NewBool(ctx, value);
        else return js::JS_NewFloat64(ctx, static_cast<double>(value));
    }

    js::JSValue invalid(const char* function) const {
        using namespace js; // for the macro
        return thrown ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "Invalid arguments for %s", function);
    }

    static js::JSValue undefined() {
        using namespace js;
        return JS_UNDEFINED;
    }

private:
    enum State { Number, Missing, Null, Other };
    static constexpr int maximum = 8;

    js::JSContext* ctx;
    js::JSValue* values;
    js::JSValue own[maximum];
    bool thrown = false; // by a getter of an argument

    Engine& engine() const { return Engine::of(ctx); }

    static js::JSValue null() {
        using namespace js;
        return JS_NULL;
    }

    bool fail() {
        thrown = true;
        return false;
    }

    static bool number(const js::JSValue& value, double& result) {
        const auto tag = JS_VALUE_GET_NORM_TAG(value);
        if (tag == js::JS_TAG_INT) result = JS_VALUE_GET_INT(value);
        else if (tag == js::JS_TAG_FLOAT64) result = JS_VALUE_GET_FLOAT64(value);
        else return false;
        return std::isfinite(result);
    }

    State property(int i, js::JSAtom name, double& result) {
        if (thrown || !js::JS_IsObject(values[i])) return Other;
        auto value = js::JS_GetProperty(ctx, values[i], name);
        if (number(value, result)) return Number;
        if (js::JS_IsException(value)) fail();
        const auto state = js::JS_IsUndefined(value) ? Missing : js::JS_IsNull(value) ? Null : Other;
        js::JS_FreeValue(ctx, value);
        return state;
    }

    bool coordinate(int i, js::JSAtom name, double& result) { return property(i, name, result) == Number; }
};

using Function = js::JSValue (*)(Arguments&);

template <Function function>
js::JSValue call(js::JSContext* ctx, js::JSValue, int count, js::JSValue* values) {
    // Exceptions must not get into QuickJS, which is written in C.
    try {
        Arguments arguments(ctx, count, values);
        return function(arguments);
    } catch (const std::exception& e) {
        return js::JS_ThrowInternalError(ctx, "%s", e.what());
    } catch (...) {
        return js::JS_ThrowInternalError(ctx, "Unknown exception in native function");
    }
}

/// Adds functions to the global object `of`.
class Namespace {
public:
    explicit Namespace(Engine& engine) : ctx(engine.get()) {
        auto global = js::JS_GetGlobalObject(ctx);
        object = js::JS_GetPropertyStr(ctx, global, "of");
        js::JS_FreeValue(ctx, global);
    }
    Namespace(const Namespace&) = delete;
    ~Namespace() { js::JS_FreeValue(ctx, object); }

    template <Function function>
    void add(const char* name) {
        js::JS_SetPropertyStr(ctx, object, name, js::JS_NewCFunction(ctx, call<function>, name, 0));
    }

private:
    js::JSContext* ctx;
    js::JSValue object;
};

} // namespace ofxChocDirect
