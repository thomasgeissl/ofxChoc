"""Object adapter for ofXml."""
from emitters import objects
from model import Argument
from modules import xml_attribute

NAME = "Xml"
CPP = "ofxChocXml::Node"
TS = "OfXml"
HEADER = "utils/ofXml.h"
CLASS = "ofXml"
TARGET = "of.Xml"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies refer to the same node.
INCLUDES = ("xmlAccess.h", "generatedXmlAttribute.h")
STORES = (("ofxChocXml::Attribute", "attributes"),)
RESULTS = {
    **xml_attribute.RESULTS,
    "node": ("OfXml", "wrap", "return toJS(ofxChocXml::store(store, {}));"),
    "node?": ("OfXml | null", "found", "return toJS(ofxChocXml::store(store, {}));"),
    "nodes": ("OfXml[]", "asNodes", "return ofxChocXml::storeAll(store, {});"),
    "attribute": ("OfXmlAttribute", "_ofXmlAttribute_wrap", "return toJS(ofxChocXml::store(attributes, {}));"),
    "attribute?": ("OfXmlAttribute | null", "asAttribute", "return toJS(ofxChocXml::store(attributes, {}));"),
    "attributes": ("OfXmlAttribute[]", "asAttributes", "return ofxChocXml::storeAll(attributes, {});"),
}
CREATES = ("appendChild", "prependChild", "insertChildAfter", "insertChildBefore",
           "appendAttribute", "prependAttribute", "setAttribute")

PRELUDE = [*xml_attribute.PRELUDE,
           "const asNodes = ids => Array.from(ids, wrap);",
           "const asAttribute = id => id < 0 ? null : _ofXmlAttribute_wrap(id);",
           "const asAttributes = ids => Array.from(ids, id => _ofXmlAttribute_wrap(id));"]
EXTRA_NATIVE = []
EXTRA_JS = []
EXTRA_TYPES = []

# The format of ofSerialize() and ofDeserialize(), but for all types of parameters.
EPILOGUE = """const { serialize, deserialize } = of;
const tagOf = item => item.getEscapedName() || "UnknownName";
const isItem = p => p instanceof of.Parameter || p instanceof of.ParameterGroup;
const save = (xml, item) => {
    if (!item.isSerializable()) return;
    const tag = tagOf(item);
    if (!isTag(tag)) throw new TypeError(`"${tag}" is not a valid XML name, rename the parameter`);
    const child = xml.getChild(tag) ?? xml.appendChild(tag);
    if (item instanceof of.ParameterGroup) for (const inner of item) save(child, inner);
    else child.set(item.toString());
};
const load = (xml, item) => {
    const child = item.isSerializable() ? xml.getChild(tagOf(item)) : null;
    if (!child) return;
    if (item instanceof of.ParameterGroup) {
        for (const inner of item) load(child, inner);
        return;
    }
    // One bad value should not stop the others from loading.
    try { item.fromString(child.getValue()); }
    catch (e) { console.warn(`Cannot load parameter ${tagOf(item)}: ${e.message}`); }
};
of.serialize = (...a) => {
    if (!(a[0] instanceof Xml)) return serialize(...a);
    if (a.length !== 2 || !isItem(a[1])) throw new TypeError("Invalid arguments for of.serialize");
    save(a[0], a[1]);
};
of.deserialize = (...a) => {
    if (!(a[0] instanceof Xml)) return deserialize(...a);
    if (a.length !== 2 || !isItem(a[1])) throw new TypeError("Invalid arguments for of.deserialize");
    load(a[0], a[1]);
};""".split("\n")


def policy(f):
    name, sig, result = f["name"], f["signature"], f["result"]
    if name == "insertChildBefore":
        f["params"][1]["name"] = "before"
    if name.startswith("operator"):
        return "skip: C++ operator, missing nodes are null"
    if "&&" in sig:
        return "skip: C++ move, nodes are copied"
    if "ofBuffer" in sig:
        return "skip: use parse"
    if result == "T" or "unsigned char" in sig:
        return "skip: C++ template or number type, use getDoubleValue and set"
    if name in CREATES:
        f["result"] = "attribute" if "Attribute" in name else "node"
    elif name in ("getChildren", "find"):
        f["result"] = "nodes"
    elif name == "getAttributes":
        f["result"] = "attributes"
    elif "Attribute" in result:
        f["result"] = "attribute?"
    elif result == "ofXml":
        f["result"] = "node?"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base == "ofXml":
        return Argument(TS, f"{var} instanceof Xml", [f"{var}.#id"], f"object(store, v[{offset}])")
    if "Attribute" in base:
        return Argument(xml_attribute.TS, f"{var} instanceof of.XmlAttribute", [f"_ofXmlAttribute_id({var})"],
                        f"ofxChocGenerated::xmlattribute::object(attributes, v[{offset}])")
    return xml_attribute.argument(param, var, offset, enums)


def check(f, param, var):
    if param["name"] == "name" and (f["name"] in CREATES or f["name"] == "setName"):
        return f"isTag({var})"
    return f"/^[ \\t]*$/.test({var})" if param["name"] == "indent" else ""


def before(f):
    return []


def after(f):
    return []


render = objects.render
