#pragma once
#include "ofMain.h"
#include "../../libs/choc/javascript/choc_javascript_QuickJS.h"
#include "registry.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <initializer_list>
#include <map>
#include <memory>
#include <stdexcept>
#include <string>
#include <type_traits>
#include <vector>

// Functions that QuickJS calls without the values of CHOC, see "Direct functions" in tools/bindings/README.md.
namespace ofxChocDirect {

namespace js = choc::javascript::quickjs;

/// Keeps the names of properties and the prototypes of values, because finding them takes longer
/// than using them.
struct Engine : js::QuickJSContext {
    const js::JSAtom x = name("x"), y = name("y"), z = name("z"), w = name("w"),
                     width = name("width"), height = name("height"),
                     r = name("r"), g = name("g"), b = name("b"), a = name("a");

    js::JSContext* get() const { return context; }
    static Engine& of(js::JSContext* ctx) {
        return *static_cast<Engine*>(static_cast<js::QuickJSContext*>(js::JS_GetContextOpaque(ctx)));
    }

    js::JSValue vec2 = undefined(), vec3 = undefined(), color = undefined(), rect = undefined(); // prototypes
    std::map<js::JSClassID, void*> stores; // of native objects, for Class

    /// Call this when `of` contains the classes of values.
    void findPrototypes() {
        releasePrototypes();
        auto global = js::JS_GetGlobalObject(context);
        auto of = js::JS_GetPropertyStr(context, global, "of");
        const auto find = [&](const char* name) {
            auto type = js::JS_GetPropertyStr(context, of, name);
            auto prototype = js::JS_GetPropertyStr(context, type, "prototype");
            js::JS_FreeValue(context, type);
            return prototype;
        };
        vec2 = find("Vec2");
        vec3 = find("Vec3");
        color = find("Color");
        rect = find("Rect");
        js::JS_FreeValue(context, of);
        js::JS_FreeValue(context, global);
    }

    /// Call this before the context ends.
    void releasePrototypes() {
        for (auto* prototype : { &vec2, &vec3, &color, &rect }) {
            js::JS_FreeValue(context, *prototype);
            *prototype = undefined();
        }
    }

    static js::JSValue undefined() {
        using namespace js; // for the macro
        return JS_UNDEFINED;
    }

private:
    js::JSAtom name(const char* text) const { return js::JS_NewAtom(context, text); } // the runtime frees them
};

/// A point that may have other properties, unlike `glm::vec2`.
struct Point {
    double x = 0, y = 0;
    operator ofVec2f() const { return ofVec2f(x, y); }
};

/// A point whose z may be missing.
struct Coordinates {
    double x = 0, y = 0, z = 0;
    operator glm::vec2() const { return glm::vec2(x, y); }
    operator glm::vec3() const { return glm::vec3(x, y, z); }
};

/// A color whose channels may be outside of 0 to 255.
struct Channels {
    double r = 0, g = 0, b = 0, a = 255;
    operator ofFloatColor() const { return ofFloatColor(float(r / 255), float(g / 255), float(b / 255), float(a / 255)); }
    operator ofColor() const { return ofColor(clamp(r), clamp(g), clamp(b), clamp(a)); }
    static double clamp(double channel) { return std::max(0.0, std::min(255.0, channel)); }
};

/// A rectangle that may have other properties, unlike `ofRectangle`.
struct Area {
    double x = 0, y = 0, width = 0, height = 0;
    operator ofRectangle() const { return ofRectangle(x, y, width, height); }
};

struct Quaternion {
    double x = 0, y = 0, z = 0, w = 1;
    operator glm::quat() const { return glm::quat(float(w), float(x), float(y), float(z)); }
};

/// A number without a fraction.
struct Integer {
    int value = 0;
    operator int() const { return value; }
};

/// The elements of a typed array. JavaScript owns them, or the mesh whose data a function returns.
template <typename T>
struct Elements {
    const T* data = nullptr;
    size_t size = 0;
};

/// The class of the JavaScript objects that own a native T, see Class.
template <typename T>
js::JSClassID& classId() {
    static js::JSClassID value = 0;
    return value;
}

/// The native object of a JavaScript object, which owns it. The store can contain a base class of T.
template <typename T, typename Stored = T>
struct Object {
    ObjectStore<Stored>* store = nullptr;
    int id = -1;
    const char* name = "";

    /// Look the object up after reading the arguments, because their getters can destroy it.
    T& get() const {
        auto* object = store->get(id);
        if (!object) throw std::runtime_error(std::string(name) + " was destroyed");
        if constexpr (std::is_same_v<T, Stored>) return *object;
        else {
            if (auto* derived = dynamic_cast<T*>(object)) return *derived;
            throw std::runtime_error(std::string("Expected a ") + name + " object");
        }
    }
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
        if (size != 1 || !coordinate(values[0], engine().x, p[0]) || !coordinate(values[0], engine().y, p[1])) return;
        const auto z = property(values[0], engine().z, p[2]), w = property(values[0], engine().w, p[3]);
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
    bool read(int i, Point& p) { return coordinate(values[i], engine().x, p.x) && coordinate(values[i], engine().y, p.y); }
    bool read(int i, glm::vec2& p) {
        double x, y, z;
        if (!coordinate(values[i], engine().x, x) || !coordinate(values[i], engine().y, y) || property(values[i], engine().z, z) != Missing) return false;
        p = glm::vec2(x, y);
        return true;
    }
    bool read(int i, glm::vec3& p) {
        double x, y, z;
        if (!coordinate(values[i], engine().x, x) || !coordinate(values[i], engine().y, y) || !coordinate(values[i], engine().z, z)) return false;
        p = glm::vec3(x, y, z);
        return true;
    }
    bool read(int i, ofRectangle& rectangle) {
        glm::vec2 p;
        double w, h;
        if (!read(i, p) || !coordinate(values[i], engine().width, w) || !coordinate(values[i], engine().height, h)) return false;
        rectangle.set(p.x, p.y, w, h);
        return true;
    }
    /// The channels go from 0 to 255.
    bool read(int i, ofColor& color) {
        double c[4];
        if (!coordinate(values[i], engine().r, c[0]) || !coordinate(values[i], engine().g, c[1]) || !coordinate(values[i], engine().b, c[2])) return false;
        const auto alpha = property(values[i], engine().a, c[3]);
        if (alpha == Missing || alpha == Null) c[3] = 255;
        else if (alpha != Number) return false;
        for (const double channel : c)
            if (channel < 0 || channel > 255) return false;
        color = ofColor(c[0], c[1], c[2], c[3]);
        return true;
    }
    bool read(int i, Coordinates& p) { return convert(values[i], p); }
    bool read(int i, Channels& c) { return convert(values[i], c); }
    bool read(int i, Area& r) {
        Coordinates p;
        if (!read(i, p) || !coordinate(values[i], engine().width, r.width) || !coordinate(values[i], engine().height, r.height)) return false;
        r.x = p.x;
        r.y = p.y;
        return true;
    }
    bool read(int i, Quaternion& q) {
        return coordinate(values[i], engine().x, q.x) && coordinate(values[i], engine().y, q.y) &&
               coordinate(values[i], engine().z, q.z) && coordinate(values[i], engine().w, q.w);
    }
    bool read(int i, Integer& result) {
        double value;
        if (!read(i, value) || value != std::trunc(value) || std::abs(value) > 2147483647.0) return false;
        result.value = static_cast<int>(value);
        return true;
    }
    /// An object whose class owns a native T, or a subclass.
    template <typename T>
    bool read(int i, Object<T>& result) {
        const auto* object = static_cast<const Object<T>*>(js::JS_GetOpaque(values[i], classId<T>()));
        if (object) result = *object;
        return object != nullptr;
    }
    /// An array of numbers, points or colors.
    template <typename Item>
    bool read(int i, std::vector<Item>& result) {
        int64_t size = 0;
        if (thrown || js::JS_IsArray(ctx, values[i]) != 1) return false;
        if (js::js_get_length64(ctx, &size, values[i])) return fail();
        for (int64_t k = 0; k < size; ++k) {
            auto value = js::JS_GetPropertyInt64(ctx, values[i], k);
            if (js::JS_IsException(value)) return fail();
            Item item;
            const bool valid = convert(value, item);
            js::JS_FreeValue(ctx, value);
            if (!valid) return false;
            result.push_back(item);
        }
        return true;
    }
    /// A Float32Array of finite numbers or a Uint32Array.
    template <typename T>
    bool read(int i, Elements<T>& result) {
        static_assert(std::is_same_v<T, float> || std::is_same_v<T, uint32_t>);
        if (!js::JS_IsObject(values[i])) return false;
        const auto* object = static_cast<const js::JSObject*>(JS_VALUE_GET_PTR(values[i]));
        if (object->class_id != (std::is_same_v<T, float> ? js::JS_CLASS_FLOAT32_ARRAY : js::JS_CLASS_UINT32_ARRAY)) return false;
        result.data = reinterpret_cast<const T*>(object->u.array.u.ptr);
        result.size = object->u.array.count;
        if constexpr (std::is_same_v<T, float>)
            for (size_t k = 0; k < result.size; ++k)
                if (!std::isfinite(result.data[k])) return false;
        return true;
    }
    /// Converts any value to a number and multiplies it, like JavaScript.
    bool multiply(int i, double factor, double& result) {
        if (thrown) return false;
        if (js::JS_ToFloat64(ctx, &result, values[i])) return fail();
        result *= factor;
        return std::isfinite(result);
    }
    bool isUndefined(int i) const { return js::JS_IsUndefined(values[i]); }
    bool isMissing(int i) const { return isUndefined(i) || js::JS_IsNull(values[i]); }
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

    js::JSValue result(const glm::vec2& p) const {
        return object(engine().vec2, { { engine().x, number(p.x) }, { engine().y, number(p.y) } });
    }
    js::JSValue result(const glm::vec3& p) const {
        return object(engine().vec3, { { engine().x, number(p.x) }, { engine().y, number(p.y) }, { engine().z, number(p.z) } });
    }
    js::JSValue result(const ofColor& c) const {
        return object(engine().color, { { engine().r, number(c.r) }, { engine().g, number(c.g) }, { engine().b, number(c.b) }, { engine().a, number(c.a) } });
    }
    js::JSValue result(const ofFloatColor& c) const {
        const auto channel = [](float value) { return std::lround(glm::clamp(value, 0.f, 1.f) * 255.f); };
        return result(ofColor(channel(c.r), channel(c.g), channel(c.b), channel(c.a)));
    }
    js::JSValue result(const ofRectangle& r) const {
        return object(engine().rect, { { engine().x, number(r.x) }, { engine().y, number(r.y) }, { engine().width, number(r.width) }, { engine().height, number(r.height) } });
    }
    /// A plain object.
    js::JSValue result(const glm::quat& q) const {
        return define(js::JS_NewObject(ctx), { { engine().x, number(q.x) }, { engine().y, number(q.y) }, { engine().z, number(q.z) }, { engine().w, number(q.w) } });
    }
    /// The 16 elements by column.
    js::JSValue result(const glm::mat4& m) const {
        std::vector<float> elements(16);
        for (int i = 0; i < 16; ++i) elements[i] = m[i / 4][i % 4];
        return result(elements);
    }
    template <typename T>
    js::JSValue result(const std::vector<T>& items) const {
        auto array = js::JS_NewArray(ctx);
        for (size_t i = 0; i < items.size(); ++i)
            js::JS_DefinePropertyValueUint32(ctx, array, uint32_t(i), result(items[i]), JS_PROP_C_W_E);
        return array;
    }
    js::JSValue result(const Elements<float>& items) const {
        return typedArray(items.data, items.size * sizeof(float), js::JS_CLASS_FLOAT32_ARRAY);
    }
    js::JSValue result(const Elements<uint32_t>& items) const {
        return typedArray(items.data, items.size * sizeof(uint32_t), js::JS_CLASS_UINT32_ARRAY);
    }

    js::JSValue invalid(const char* function) const {
        using namespace js; // for the macro
        return thrown ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "Invalid arguments for %s", function);
    }

    static js::JSValue undefined() { return Engine::undefined(); }

private:
    enum State { Number, Missing, Null, Other };
    static constexpr int maximum = 8;

    js::JSContext* ctx;
    js::JSValue* values;
    js::JSValue own[maximum];
    bool thrown = false; // by a getter of an argument

    Engine& engine() const { return Engine::of(ctx); }

    js::JSValue number(double value) const { return js::JS_NewFloat64(ctx, value); }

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

    State property(js::JSValue object, js::JSAtom name, double& result) {
        if (thrown || !js::JS_IsObject(object)) return Other;
        auto value = js::JS_GetProperty(ctx, object, name);
        if (number(value, result)) return Number;
        if (js::JS_IsException(value)) fail();
        const auto state = js::JS_IsUndefined(value) ? Missing : js::JS_IsNull(value) ? Null : Other;
        js::JS_FreeValue(ctx, value);
        return state;
    }

    bool coordinate(js::JSValue object, js::JSAtom name, double& result) { return property(object, name, result) == Number; }

    bool convert(js::JSValue value, Coordinates& p) {
        if (!coordinate(value, engine().x, p.x) || !coordinate(value, engine().y, p.y)) return false;
        const auto z = property(value, engine().z, p.z);
        if (z == Missing) p.z = 0;
        return z == Number || z == Missing;
    }
    bool convert(js::JSValue value, Channels& c) {
        if (!coordinate(value, engine().r, c.r) || !coordinate(value, engine().g, c.g) || !coordinate(value, engine().b, c.b)) return false;
        const auto alpha = property(value, engine().a, c.a);
        if (alpha == Missing || alpha == Null) c.a = 255;
        return alpha != Other;
    }
    static bool convert(js::JSValue value, uint32_t& result) {
        double item;
        if (!number(value, item) || item != std::trunc(item) || item < 0 || item > 4294967295.0) return false;
        result = static_cast<uint32_t>(item);
        return true;
    }

    js::JSValue object(js::JSValue prototype, std::initializer_list<std::pair<js::JSAtom, js::JSValue>> properties) const {
        return define(js::JS_NewObjectProto(ctx, prototype), properties);
    }

    js::JSValue define(js::JSValue result, std::initializer_list<std::pair<js::JSAtom, js::JSValue>> properties) const {
        for (const auto& [name, value] : properties)
            js::JS_DefinePropertyValue(ctx, result, name, value, JS_PROP_C_W_E);
        return result;
    }

    js::JSValue typedArray(const void* data, size_t bytes, int type) const {
        static const uint8_t empty = 0;
        auto buffer = js::JS_NewArrayBufferCopy(ctx, bytes ? static_cast<const uint8_t*>(data) : &empty, bytes);
        if (js::JS_IsException(buffer)) return buffer;
        js::JSValue arguments[] = { buffer, undefined(), undefined() }; // the function always reads three
        auto result = js::js_typed_array_constructor(ctx, undefined(), 3, arguments, type);
        js::JS_FreeValue(ctx, buffer);
        return result;
    }
};

/// Exceptions must not get into QuickJS, which is written in C.
template <typename Body>
js::JSValue guard(js::JSContext* ctx, Body&& body) {
    try {
        return body();
    } catch (const std::exception& e) {
        return js::JS_ThrowInternalError(ctx, "%s", e.what());
    } catch (...) {
        return js::JS_ThrowInternalError(ctx, "Unknown exception in native function");
    }
}

using Function = js::JSValue (*)(Arguments&);

template <Function function>
js::JSValue call(js::JSContext* ctx, js::JSValue, int count, js::JSValue* values) {
    return guard(ctx, [&] {
        Arguments arguments(ctx, count, values);
        return function(arguments);
    });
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

/// The base of a JavaScript class whose methods QuickJS calls directly. Its constructor takes the
/// id of an object in the store, and the finalizer removes the object.
/// If `Stored` is a base class of T, then the class extends the one of `Stored`.
template <typename T, typename Stored = T>
class Class {
public:
    using Method = js::JSValue (*)(const Object<T, Stored>&, Arguments&);

    /// Creates the global `_ofNAME_Object`, which the class NAME extends.
    Class(Engine& engine, const char* n, ObjectStore<T>& store) : Class(engine, n) {
        js::JS_NewClassID(&id());
        js::JSClassDef definition {};
        definition.class_name = n;
        definition.finalizer = finalize;
        js::JS_NewClass(js::JS_GetRuntime(ctx), id(), &definition);
        engine.stores[id()] = &store;
        const auto base = "_of" + std::string(n) + "_Object";
        auto constructor = js::JS_NewCFunction2(ctx, construct, base.c_str(), 1, js::JS_CFUNC_constructor, 0);
        auto prototype = js::JS_NewObject(ctx);
        js::JS_SetConstructor(ctx, constructor, prototype);
        js::JS_FreeValue(ctx, prototype);
        setGlobal(base.c_str(), constructor);
    }

    /// For a subclass, whose objects belong to the base class.
    Class(Engine& engine, const char* n) : ctx(engine.get()), name(n) { label() = n; }

    /// Adds a method after the class exists, which is a global or a part of `of`.
    template <Method method>
    void add(const char* function) const {
        auto global = js::JS_GetGlobalObject(ctx);
        auto of = js::JS_GetPropertyStr(ctx, global, "of");
        auto type = js::JS_GetPropertyStr(ctx, global, name);
        if (js::JS_IsUndefined(type)) type = js::JS_GetPropertyStr(ctx, of, name);
        auto prototype = js::JS_GetPropertyStr(ctx, type, "prototype");
        js::JS_DefinePropertyValueStr(ctx, prototype, function, js::JS_NewCFunction(ctx, call<method>, function, 0),
                                      JS_PROP_WRITABLE | JS_PROP_CONFIGURABLE);
        for (auto value : { prototype, type, of, global }) js::JS_FreeValue(ctx, value);
    }

private:
    js::JSContext* ctx;
    const char* name;

    static js::JSClassID& id() { return classId<Stored>(); }
    static const char*& label() {
        static const char* value = nullptr;
        return value;
    }

    void setGlobal(const char* key, js::JSValue value) const {
        auto global = js::JS_GetGlobalObject(ctx);
        js::JS_SetPropertyStr(ctx, global, key, value);
        js::JS_FreeValue(ctx, global);
    }

    static js::JSValue construct(js::JSContext* ctx, js::JSValue target, int count, js::JSValue* values) {
        using namespace js; // for the macro
        int32_t object = 0;
        if (count != 1 || JS_ToInt32(ctx, &object, values[0])) return JS_ThrowTypeError(ctx, "Expected an object id");
        auto prototype = JS_GetPropertyStr(ctx, target, "prototype");
        if (JS_IsException(prototype)) return prototype;
        auto result = JS_NewObjectProtoClass(ctx, prototype, id());
        JS_FreeValue(ctx, prototype);
        if (JS_IsException(result)) return result;
        return guard(ctx, [&] {
            auto* store = static_cast<ObjectStore<T>*>(Engine::of(ctx).stores.at(id()));
            JS_SetOpaque(result, new Object<T> { store, object, label() });
            return result;
        });
    }

    static void finalize(js::JSRuntime*, js::JSValue value) {
        // Finalizers must not call into JavaScript or throw.
        std::unique_ptr<Object<T>> object(static_cast<Object<T>*>(js::JS_GetOpaque(value, id())));
        if (!object) return;
        try { object->store->remove(object->id); } catch (...) {}
    }

    template <Method method>
    static js::JSValue call(js::JSContext* ctx, js::JSValue self, int count, js::JSValue* values) {
        const auto* object = static_cast<const Object<Stored>*>(js::JS_GetOpaque(self, id()));
        if (!object) return js::JS_ThrowTypeError(ctx, "Expected a %s object", label());
        return guard(ctx, [&] {
            Arguments arguments(ctx, count, values);
            const auto result = method({ object->store, object->id, label() }, arguments);
            // Methods without a result return the object.
            return js::JS_IsUndefined(result) ? js::JS_DupValue(ctx, self) : result;
        });
    }
};

} // namespace ofxChocDirect
