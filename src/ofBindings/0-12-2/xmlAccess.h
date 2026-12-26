#pragma once
#include "ofMain.h"
#include "fileAccess.h"
#include "registry.h"
#include <clocale>
#include <memory>
#include <stdexcept>
#include <unordered_map>
#include <vector>

// XML nodes for scripts. A native ofXml keeps pointing to a node after its removal,
// see "XML" in tools/bindings/README.md.
namespace ofxChocXml {

struct Place;

struct Document {
    pugi::xml_document tree;
    std::unordered_map<const void*, std::weak_ptr<Place>> places; // the nodes and attributes that scripts refer to

    /// Marks everything inside a node as removed. Call this before removing it.
    void forget(const pugi::xml_node& top);
    void forget(const void* key);
};

/// A node or attribute, shared by all objects that refer to it.
struct Place {
    std::shared_ptr<Document> document;
    pugi::xml_node node; // the element, if this is an attribute
    pugi::xml_attribute attribute;
    bool removed = false;

    Place(std::shared_ptr<Document> d, pugi::xml_node n, pugi::xml_attribute a) : document(std::move(d)), node(n), attribute(a) {}
    Place(const Place&) = delete;
    ~Place() { if (!removed) document->places.erase(key()); }

    const void* key() const {
        return attribute ? static_cast<const void*>(attribute.internal_object()) : node.internal_object();
    }

    static std::shared_ptr<Place> find(const std::shared_ptr<Document>& document, pugi::xml_node node, pugi::xml_attribute attribute = {}) {
        auto place = std::make_shared<Place>(document, node, attribute);
        auto& known = document->places[place->key()];
        if (auto existing = known.lock()) {
            place->removed = true; // keeps the entry
            return existing;
        }
        known = place;
        return place;
    }
};

inline void Document::forget(const void* key) {
    const auto found = places.find(key);
    if (found == places.end()) return;
    if (auto place = found->second.lock()) place->removed = true;
    places.erase(key);
}

inline void Document::forget(const pugi::xml_node& top) {
    auto node = top;
    while (true) {
        forget(static_cast<const void*>(node.internal_object()));
        for (const auto& attribute : node.attributes()) forget(static_cast<const void*>(attribute.internal_object()));
        if (node.first_child()) {
            node = node.first_child();
            continue;
        }
        while (node != top && !node.next_sibling()) node = node.parent();
        if (node == top) return;
        node = node.next_sibling();
    }
}

/// Reads a number with a decimal point in every locale.
template<typename Source>
double number(const Source& source) {
    const std::string locale = std::setlocale(LC_NUMERIC, nullptr);
    std::setlocale(LC_NUMERIC, "C");
    const double result = source.as_double();
    std::setlocale(LC_NUMERIC, locale.c_str());
    return result;
}

inline void checkNew(const pugi::xml_node& element, const std::string& name) {
    if (element.attribute(name.c_str())) throw std::invalid_argument("The element already has an attribute named " + name);
}

struct Attribute {
    std::shared_ptr<Place> place;

    static std::shared_ptr<Attribute> make(const Place& element, pugi::xml_attribute attribute) {
        if (!attribute) return nullptr;
        return std::make_shared<Attribute>(Attribute { Place::find(element.document, element.node, attribute) });
    }

    pugi::xml_attribute& get() const {
        if (place->removed) throw std::runtime_error("XmlAttribute was removed");
        return place->attribute;
    }

    std::string getName() const { return get().name(); }
    void setName(const std::string& name) {
        if (name == getName()) return;
        checkNew(place->node, name);
        get().set_name(name.c_str());
    }
    std::string getValue() const { return get().as_string(); }
    int getIntValue() const { return get().as_int(); }
    unsigned int getUintValue() const { return get().as_uint(); }
    double getFloatValue() const { return number(get()); }
    double getDoubleValue() const { return number(get()); }
    bool getBoolValue() const { return get().as_bool(); }
    void set(const std::string& value) { get().set_value(value.c_str()); }
    std::shared_ptr<Attribute> getNextAttribute() const { return make(*place, get().next_attribute()); }
    std::shared_ptr<Attribute> getPreviousAttribute() const { return make(*place, get().previous_attribute()); }
};

struct Node {
    using Pointer = std::shared_ptr<Node>;
    using AttributePointer = std::shared_ptr<Attribute>;
    std::shared_ptr<Place> place;

    Node() { clear(); }
    explicit Node(std::shared_ptr<Place> p) : place(std::move(p)) {}

    // ── Documents ──
    // Like natively, these replace the document of this object only.
    void clear() { open(std::make_shared<Document>()); }

    bool load(const of::filesystem::path& path) {
        auto document = std::make_shared<Document>();
        const auto result = document->tree.load_file(ofxChocFiles::resolve(path).c_str());
        if (!result) return ofxChocFiles::problem(std::string("Cannot load XML, ") + result.description(), path);
        open(document);
        return true;
    }

    bool parse(const std::string& text) {
        auto document = std::make_shared<Document>();
        const auto result = document->tree.load_string(text.c_str());
        if (!result) {
            ofLogError("ofxChoc") << "Cannot parse XML at byte " << result.offset << ": " << result.description();
            return false;
        }
        open(document);
        return true;
    }

    /// The native functions only work for whole documents.
    bool save(const of::filesystem::path& path) const {
        const auto file = ofxChocFiles::resolve(path);
        bool ok = false;
        if (isDocument()) ok = place->document->tree.save_file(file.c_str());
        else {
            pugi::xml_document copy;
            ok = copy.append_copy(get()) && copy.save_file(file.c_str());
        }
        return ok || ofxChocFiles::problem("Cannot save XML", path);
    }

    std::string toString(const std::string& indent = "\t") const {
        std::ostringstream stream;
        get().print(stream, indent.c_str());
        return stream.str();
    }

    // ── Nodes ──
    Pointer getParent() const { return make(get().parent()); }
    Pointer getFirstChild() const { return make(get().first_child()); }
    Pointer getLastChild() const { return make(get().last_child()); }
    Pointer getChild(const std::string& name) const { return make(get().child(name.c_str())); }
    Pointer getNextSibling() const { return make(get().next_sibling()); }
    Pointer getNextSibling(const std::string& name) const { return make(get().next_sibling(name.c_str())); }
    Pointer getPreviousSibling() const { return make(get().previous_sibling()); }
    Pointer getPreviousSibling(const std::string& name) const { return make(get().previous_sibling(name.c_str())); }

    std::vector<Pointer> getChildren() const { return list(get().children()); }
    std::vector<Pointer> getChildren(const std::string& name) const { return list(get().children(name.c_str())); }

    Pointer appendChild(const std::string& name) { return added(get().append_child(name.c_str())); }
    Pointer prependChild(const std::string& name) { return added(get().prepend_child(name.c_str())); }
    Pointer appendChild(const Node& other) { return added(get().append_copy(other.content())); }
    Pointer prependChild(const Node& other) { return added(get().prepend_copy(other.content())); }
    Pointer insertChildAfter(const std::string& name, const Node& child) {
        return added(get().insert_child_after(name.c_str(), checkChild(child)));
    }
    Pointer insertChildBefore(const std::string& name, const Node& child) {
        return added(get().insert_child_before(name.c_str(), checkChild(child)));
    }

    bool removeChild(const std::string& name) { return remove(get().child(name.c_str())); }
    bool removeChild(const Node& child) { return child.get().parent() == get() && remove(child.get()); }

    // ── Attributes ──
    AttributePointer getAttribute(const std::string& name) const { return Attribute::make(*place, get().attribute(name.c_str())); }
    AttributePointer getFirstAttribute() const { return Attribute::make(*place, get().first_attribute()); }
    AttributePointer getLastAttribute() const { return Attribute::make(*place, get().last_attribute()); }
    std::vector<AttributePointer> getAttributes() const {
        std::vector<AttributePointer> result;
        for (const auto& attribute : get().attributes()) result.push_back(Attribute::make(*place, attribute));
        return result;
    }
    AttributePointer appendAttribute(const std::string& name) {
        checkNew(element(), name);
        return Attribute::make(*place, get().append_attribute(name.c_str()));
    }
    AttributePointer prependAttribute(const std::string& name) {
        checkNew(element(), name);
        return Attribute::make(*place, get().prepend_attribute(name.c_str()));
    }
    AttributePointer setAttribute(const std::string& name, const std::string& value) {
        auto attribute = getAttribute(name);
        if (!attribute) attribute = appendAttribute(name);
        attribute->set(value);
        return attribute;
    }
    bool removeAttribute(const std::string& name) { return remove(get().attribute(name.c_str())); }
    bool removeAttribute(const Attribute& attribute) {
        const auto found = attribute.get();
        return attribute.place->node == get() && remove(found);
    }

    // ── Search ──
    Pointer findFirst(const std::string& path) const {
        const auto found = select(path);
        return found.empty() ? nullptr : make(found.first().node());
    }
    std::vector<Pointer> find(const std::string& path) const {
        auto found = select(path);
        found.sort();
        std::vector<Pointer> result;
        for (const auto& item : found) result.push_back(make(item.node()));
        return result;
    }

    // ── Values ──
    std::string getName() const { return get().name(); }
    void setName(const std::string& name) {
        if (!get().set_name(name.c_str())) throw std::invalid_argument("Only elements have a name");
    }
    std::string getValue() const { return get().text().as_string(); }
    int getIntValue() const { return get().text().as_int(); }
    unsigned int getUintValue() const { return get().text().as_uint(); }
    double getFloatValue() const { return number(get().text()); }
    double getDoubleValue() const { return number(get().text()); }
    bool getBoolValue() const { return get().text().as_bool(); }
    void set(const std::string& value) {
        if (isDocument()) throw std::invalid_argument("A document has no value, use appendChild()");
        get().text().set(value.c_str());
    }

private:
    void open(const std::shared_ptr<Document>& document) { place = Place::find(document, document->tree.root()); }

    pugi::xml_node& get() const {
        if (place->removed) throw std::runtime_error("Xml node was removed");
        return place->node;
    }
    bool isDocument() const { return get().type() == pugi::node_document; }

    pugi::xml_node& element() const {
        if (get().type() != pugi::node_element) throw std::invalid_argument("Only elements have attributes");
        return get();
    }

    /// What to copy into another node.
    pugi::xml_node content() const {
        const auto node = isDocument() ? place->document->tree.document_element() : get();
        if (!node) throw std::invalid_argument("The document is empty");
        return node;
    }

    const pugi::xml_node& checkChild(const Node& child) const {
        if (child.get().parent() != get()) throw std::invalid_argument("The other node is not a child of this node");
        return child.get();
    }

    Pointer make(const pugi::xml_node& node) const {
        return node ? std::make_shared<Node>(Place::find(place->document, node)) : nullptr;
    }
    Pointer added(const pugi::xml_node& node) const {
        if (!node) throw std::invalid_argument("Only elements and documents have children");
        return make(node);
    }

    template<typename Range>
    std::vector<Pointer> list(const Range& range) const {
        std::vector<Pointer> result;
        for (const auto& node : range) result.push_back(make(node));
        return result;
    }

    bool remove(const pugi::xml_node& child) {
        if (!child) return false;
        place->document->forget(child);
        return get().remove_child(child);
    }
    bool remove(const pugi::xml_attribute& attribute) {
        if (!attribute) return false;
        place->document->forget(static_cast<const void*>(attribute.internal_object()));
        return get().remove_attribute(attribute);
    }

    pugi::xpath_node_set select(const std::string& path) const {
        auto found = get().select_nodes(path.c_str());
        for (const auto& item : found)
            if (item.attribute()) throw std::invalid_argument("The path selects attributes, select their elements and use getAttribute()");
        return found;
    }
};

template<typename T>
int store(ObjectStore<T>& objects, std::shared_ptr<T> object) {
    return object ? objects.add(std::move(object)) : -1;
}

template<typename T>
choc::value::Value storeAll(ObjectStore<T>& objects, const std::vector<std::shared_ptr<T>>& list) {
    return choc::value::createArray(uint32_t(list.size()), [&](uint32_t i) { return objects.add(list[i]); });
}

} // namespace ofxChocXml
