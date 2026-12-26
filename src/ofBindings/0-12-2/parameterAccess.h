#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include <algorithm>
#include <functional>
#include <map>
#include <memory>
#include <stdexcept>

// Parameters whose type is only known at runtime, and groups without the undefined behavior
// of the native functions, see "Parameters" in tools/bindings/README.md.
namespace ofxChocParameters {

using JsValue = choc::value::Value;
using Reference = std::shared_ptr<ofAbstractParameter>;

inline float numberAt(const JsValue& v, uint32_t i) { return v.isArray() && i < v.size() ? v[i].getWithDefault<float>(0) : 0; }

template<typename... N>
JsValue numbers(N... n) {
    const double list[] = { double(n)... };
    return choc::value::createArray(uint32_t(sizeof...(N)), [&](uint32_t i) { return list[i]; });
}

/// The name of a type, and its form in the calls between JavaScript and C++.
template<typename T> struct Type {
    static T read(const JsValue& v) { return fromJS<T>(&v); }
    static JsValue write(const T& v) { return toJS(v); }
};
template<> struct Type<glm::vec2> {
    static glm::vec2 read(const JsValue& v) { return { numberAt(v, 0), numberAt(v, 1) }; }
    static JsValue write(const glm::vec2& v) { return numbers(v.x, v.y); }
};
template<> struct Type<glm::vec3> {
    static glm::vec3 read(const JsValue& v) { return { numberAt(v, 0), numberAt(v, 1), numberAt(v, 2) }; }
    static JsValue write(const glm::vec3& v) { return numbers(v.x, v.y, v.z); }
};
template<> struct Type<ofColor> {
    static ofColor read(const JsValue& v) { return ofColor(numberAt(v, 0), numberAt(v, 1), numberAt(v, 2), numberAt(v, 3)); }
    static JsValue write(const ofColor& v) { return numbers(v.r, v.g, v.b, v.a); }
};
template<> struct Type<ofRectangle> {
    static ofRectangle read(const JsValue& v) { return ofRectangle(numberAt(v, 0), numberAt(v, 1), numberAt(v, 2), numberAt(v, 3)); }
    static JsValue write(const ofRectangle& v) { return numbers(v.x, v.y, v.width, v.height); }
};

/// Calls f with the native type of a value, or returns false.
template<typename F>
bool withType(const std::string& kind, F f) {
    if (kind == "float") f(double());
    else if (kind == "int") f(int());
    else if (kind == "bool") f(bool());
    else if (kind == "string") f(std::string());
    else if (kind == "vec2") f(glm::vec2());
    else if (kind == "vec3") f(glm::vec3());
    else if (kind == "color") f(ofColor());
    else if (kind == "rect") f(ofRectangle());
    else return false;
    return true;
}

inline std::string kindOf(const ofAbstractParameter& p) {
    if (dynamic_cast<const ofParameterGroup*>(&p)) return "group";
    if (p.isOfType<void>()) return "void";
    for (const char* kind : { "float", "int", "bool", "string", "vec2", "vec3", "color", "rect" }) {
        bool found = false;
        withType(kind, [&](auto type) { found = p.isOfType<decltype(type)>(); });
        if (found) return kind;
    }
    return "unknown";
}

inline Reference create(const std::string& kind, const std::string& name, const JsValue& value, const JsValue* min, const JsValue* max) {
    Reference result;
    const bool found = withType(kind, [&](auto type) {
        using T = decltype(type);
        if (min && max) result = std::make_shared<ofParameter<T>>(name, Type<T>::read(value), Type<T>::read(*min), Type<T>::read(*max));
        else result = std::make_shared<ofParameter<T>>(name, Type<T>::read(value));
    });
    return found ? result : std::make_shared<ofParameter<void>>(name);
}

/// Whether the group or a group inside it holds the parameter.
inline bool holds(const ofParameterGroup& group, const ofAbstractParameter& p, bool deep = true) {
    for (const auto& child : group) {
        if (child->isReferenceTo(p)) return true;
        const auto* inner = deep ? dynamic_cast<const ofParameterGroup*>(child.get()) : nullptr;
        if (inner && holds(*inner, p)) return true;
    }
    return false;
}

/// JavaScript functions that wait for changes.
struct Listeners {
    std::function<void(int listener, const ofAbstractParameter* changed)> call;

    int add(const Reference& p) {
        const int id = next++;
        std::unique_ptr<of::priv::AbstractEventToken> token;
        const auto notify = [this, id] { invoke(id, nullptr); };
        if (auto* group = dynamic_cast<ofParameterGroup*>(p.get())) {
            // The native group still reports parameters that were removed.
            std::weak_ptr<ofAbstractParameter> weak = p;
            token = group->parameterChangedE().newListener([this, id, weak](ofAbstractParameter& changed) {
                const auto owner = weak.lock();
                if (owner && holds(owner->castGroup(), changed)) invoke(id, &changed);
            });
        } else if (p->isOfType<void>()) {
            token = p->cast<void>().newListener([notify] { notify(); });
        } else {
            withType(kindOf(*p), [&](auto type) {
                using T = decltype(type);
                token = p->cast<T>().newListener([notify](T&) { notify(); });
            });
        }
        entries[id] = { p, std::move(token) };
        return id;
    }

    void remove(int id) { entries.erase(id); }
    void clear() { entries.clear(); }

    std::vector<int> of(const ofAbstractParameter& p) const {
        std::vector<int> ids;
        for (const auto& entry : entries)
            if (entry.second.target->isReferenceTo(p)) ids.push_back(entry.first);
        return ids;
    }

    /// Native loops over the parents of a parameter break if a listener adds another.
    static int& running() {
        static int count = 0;
        return count;
    }

private:
    struct Entry {
        Reference target; // outlives the token
        std::unique_ptr<of::priv::AbstractEventToken> token;
    };
    std::map<int, Entry> entries;
    int next = 0;

    void invoke(int id, const ofAbstractParameter* changed) {
        if (!call || !entries.count(id)) return;
        ++running();
        try { call(id, changed); } catch (...) {} // must not leave the parameter in its notifying state
        --running();
    }
};

struct Group;

struct Parameter {
    Reference reference;
    explicit Parameter(Reference p) : reference(std::move(p)) {}

    JsValue get() const { return read([](auto& p) { return p.get(); }); }
    JsValue getMin() const { return read([](auto& p) { return p.getMin(); }); }
    JsValue getMax() const { return read([](auto& p) { return p.getMax(); }); }
    JsValue getInit() const { return read([](auto& p) { return p.getInit(); }); }

    void set(const JsValue& v) { write(v, [](auto& p, const auto& value) { p.set(value); }); }
    void set(const std::string& name, const JsValue& v) {
        setName(name);
        set(v);
    }
    void set(const std::string& name, const JsValue& v, const JsValue& min, const JsValue& max) {
        setName(name);
        setMin(min);
        setMax(max);
        setInit(v);
        set(v);
    }
    void setWithoutEventNotifications(const JsValue& v) { write(v, [](auto& p, const auto& value) { p.setWithoutEventNotifications(value); }); }
    void setMin(const JsValue& v) { write(v, [](auto& p, const auto& value) { p.setMin(value); }); }
    void setMax(const JsValue& v) { write(v, [](auto& p, const auto& value) { p.setMax(value); }); }
    void setInit(const JsValue& v) { write(v, [](auto& p, const auto& value) { p.setInit(value); }); }

    void trigger() {
        const auto keep = reference;
        if (!keep->isOfType<void>()) throw std::invalid_argument("Only a Parameter without a value can be triggered");
        keep->cast<void>().trigger();
    }
    bool isInit() const { return reference->isInit(); }
    void reInit() {
        const auto keep = reference; // a listener may destroy this object
        keep->reInit();
    }

    std::string getName() const { return reference->getName(); }
    std::string getEscapedName() const { return reference->getEscapedName(); }
    void setName(const std::string& name) {
        if (name == getName()) return;
        // Groups find their parameters through the name that these had in add().
        if (parent()) throw std::invalid_argument("Rename the Parameter before adding it to a group");
        reference->setName(name);
    }
    std::string valueType() const { return kindOf(*reference); }

    bool isSerializable() const { return reference->isSerializable(); }
    void setSerializable(bool on) { any([on](auto& p) { p.setSerializable(on); }); }
    bool isReadOnly() const { return reference->isReadOnly(); }
    void enableEvents() { any([](auto& p) { p.enableEvents(); }); }
    void disableEvents() { any([](auto& p) { p.disableEvents(); }); }
    size_t getNumListeners() const {
        size_t count = 0;
        any([&](auto& p) { count = p.getNumListeners(); });
        return count;
    }
    bool isReferenceTo(const Parameter& other) const { return reference->isReferenceTo(*other.reference); }

    std::shared_ptr<Group> getFirstParent() const;
    std::vector<std::string> getGroupHierarchyNames() const {
        return parent() ? reference->getGroupHierarchyNames() : std::vector<std::string>{ getEscapedName() };
    }

private:
    template<typename F>
    void any(F f) const {
        const auto keep = reference;
        if (keep->isOfType<void>()) f(keep->cast<void>());
        else withType(kindOf(*keep), [&](auto type) { f(keep->cast<decltype(type)>()); });
    }

    template<typename F>
    JsValue read(F f) const {
        JsValue result;
        withType(kindOf(*reference), [&](auto type) {
            using T = decltype(type);
            result = Type<T>::write(f(std::as_const(reference->cast<T>())));
        });
        return result;
    }

    template<typename F>
    void write(const JsValue& v, F f) {
        const auto keep = reference;
        if (!withType(kindOf(*keep), [&](auto type) {
                using T = decltype(type);
                f(keep->cast<T>(), Type<T>::read(v));
            })) throw std::invalid_argument("This Parameter has no value, use trigger()");
    }

    /// The native parameter keeps its link to a group that has removed it.
    std::shared_ptr<ofParameterGroup> parent() const {
        std::shared_ptr<ofParameterGroup> result;
        any([&](auto& p) {
            auto group = std::make_shared<ofParameterGroup>(p.getFirstParent());
            if (*group && holds(*group, p, false)) result = group;
        });
        return result;
    }
};

struct Group {
    std::shared_ptr<ofParameterGroup> reference;
    explicit Group(std::shared_ptr<ofParameterGroup> group) : reference(std::move(group)) {}
    explicit Group(const std::string& name = "") : reference(std::make_shared<ofParameterGroup>(name)) {}

    /// The native function accepts parameters that it can neither find nor remove later.
    void check(const ofAbstractParameter& p) const {
        if (Listeners::running()) throw std::logic_error("Add parameters outside of listeners");
        if (reference->contains(p.getName().empty() ? p.getEscapedName() : p.getName()))
            throw std::invalid_argument("The ParameterGroup already has a parameter named " + p.getEscapedName());
        const auto* group = dynamic_cast<const ofParameterGroup*>(&p);
        if (group && (group->isReferenceTo(*reference) || holds(*group, *reference)))
            throw std::invalid_argument("A ParameterGroup cannot contain itself");
    }
    void add(ofAbstractParameter& p) {
        check(p);
        reference->add(p);
    }

    void remove(size_t index) { reference->remove(reference->get(index).getEscapedName()); }
    void remove(const std::string& name) { reference->remove(name); }
    void remove(const ofAbstractParameter& p) {
        for (size_t i = 0; i < size(); ++i)
            if (reference->get(i).isReferenceTo(p)) return remove(i);
    }
    /// The native function only empties this reference, not the group inside its parent.
    void clear() {
        for (size_t i = size(); i > 0; --i) remove(i - 1);
    }

    bool contains(const std::string& name) const { return reference->contains(name); }
    int getPosition(const std::string& name) const { return contains(name) ? reference->getPosition(name) : -1; }
    size_t size() const { return reference->size(); }
    std::string getName() const { return reference->getName(); }
    std::string getName(size_t index) const { return reference->getName(index); }
    std::string getType(size_t index) const { return kindOf(reference->get(index)); }
    std::string valueType() const { return "group"; }
    std::string getEscapedName() const { return reference->getEscapedName(); }
    void setName(const std::string& name) {
        if (name == getName()) return;
        if (getGroupHierarchyNames().size() > 1) throw std::invalid_argument("Rename the ParameterGroup before adding it to another");
        reference->setName(name);
    }
    std::vector<std::string> getGroupHierarchyNames() const { return reference->getGroupHierarchyNames(); }
    std::string toString() const { return reference->toString(); }
    bool isInit() const { return reference->isInit(); }
    void reInit() {
        const auto keep = reference;
        keep->reInit();
    }
    bool isSerializable() const { return reference->isSerializable(); }
    void setSerializable(bool on) { reference->setSerializable(on); }
    bool isReadOnly() const { return false; }
    bool isReferenceTo(const Group& other) const { return reference->isReferenceTo(*other.reference); }
};

inline std::shared_ptr<Group> Parameter::getFirstParent() const {
    auto group = parent();
    return group ? std::make_shared<Group>(std::move(group)) : nullptr;
}

inline JsValue strings(const std::vector<std::string>& list) {
    return choc::value::createArray(uint32_t(list.size()), [&](uint32_t i) { return list[i]; });
}

/// Functions that need both kinds of objects.
struct Objects {
    ObjectStore<Parameter>& parameters;
    ObjectStore<Group>& groups;

    Reference find(const JsValue* isGroup, const JsValue* id) const {
        if (fromJS<bool>(isGroup)) return group(id)->reference;
        if (auto* parameter = parameters.get(int(numVal(id, -1)))) return parameter->reference;
        throw std::runtime_error("Parameter was destroyed");
    }

    std::shared_ptr<Group> group(const JsValue* id) const {
        const auto found = groups.items.find(int(numVal(id, -1)));
        if (found == groups.items.end()) throw std::runtime_error("ParameterGroup was destroyed");
        return found->second;
    }

    /// Gives an element of a group to JavaScript.
    JsValue wrap(const ofAbstractParameter& p) const {
        auto copy = p.newReference();
        if (auto group = std::dynamic_pointer_cast<ofParameterGroup>(copy))
            return choc::value::createObject("", "group", true, "id", groups.add(std::make_shared<Group>(group)));
        return choc::value::createObject("", "group", false, "id", parameters.add(std::make_shared<Parameter>(copy)));
    }
};

inline void bindListeners(choc::javascript::Context& ctx, ObjectStore<Parameter>& parameters, ObjectStore<Group>& groups, Listeners& listeners) {
    const Objects objects { parameters, groups };
    ctx.registerFunction("_ofParameter_listen", [objects, &listeners](choc::javascript::ArgumentList v) -> JsValue {
        return toJS(listeners.add(objects.find(v[0], v[1])));
    });
    ctx.registerFunction("_ofParameter_listeners", [objects, &listeners](choc::javascript::ArgumentList v) -> JsValue {
        const auto ids = listeners.of(*objects.find(v[0], v[1]));
        return choc::value::createArray(uint32_t(ids.size()), [&](uint32_t i) { return ids[i]; });
    });
    ctx.registerFunction("_ofParameter_unlisten", [&listeners](choc::javascript::ArgumentList v) -> JsValue {
        listeners.remove(int(numVal(v[0], -1)));
        return {};
    });
    ctx.registerFunction("_ofParameterGroup_add", [objects](choc::javascript::ArgumentList v) -> JsValue {
        auto group = objects.group(v[0]);
        group->add(*objects.find(v[1], v[2]));
        return {};
    });
    ctx.registerFunction("_ofParameterGroup_removeItem", [objects](choc::javascript::ArgumentList v) -> JsValue {
        auto group = objects.group(v[0]);
        group->remove(*objects.find(v[1], v[2]));
        return {};
    });
    ctx.registerFunction("_ofParameterGroup_item", [objects](choc::javascript::ArgumentList v) -> JsValue {
        auto group = objects.group(v[0]);
        const double index = numVal(v[1], -1);
        if (!(index >= 0 && index < double(group->size()))) return {};
        return objects.wrap(group->reference->get(size_t(index)));
    });
}

} // namespace ofxChocParameters
