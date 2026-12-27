"""Object adapter for ofXml::Attribute."""
from emitters import objects
from model import Argument

NAME = "XmlAttribute"
CPP = "ofxChocXml::Attribute"
TS = "OfXmlAttribute"
HEADER = "utils/ofXml.h"
CLASS = "ofXml::Attribute"
TARGET = "of.XmlAttribute"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies refer to the same attribute.
INCLUDES = ("xmlAccess.h",)
VALUE = "string | number | boolean"
RESULTS = {"attribute?": ("OfXmlAttribute | null", "found", "return toJS(ofxChocXml::store(store, {}));"),
           "unsigned int": ("number", None, "return toJS({});"), "double": ("number", None, "return toJS({});")}

# The names that the parser can read again. Others would break the file.
PRELUDE = r"""const isText = v => typeof v === "string" && !v.includes("\0");
const isTag = v => typeof v === "string" && /^[A-Za-z_:\u0080-\uFFFF][-\w:.\u0080-\uFFFF]*$/.test(v);
const isValue = v => isText(v) || typeof v === "boolean" || Number.isFinite(v);
// Like in C++, booleans become 1 and 0. Lone surrogates have no UTF-8 form.
const text = v => String(typeof v === "boolean" ? +v : v).replace(/[\uD800-\uDFFF]/gu, "\uFFFD");
const found = id => id < 0 ? null : wrap(id);""".split("\n")
EXTRA_NATIVE = []
EXTRA_JS = ["    static idOf(attribute) { return attribute.#id; }"]
EXTRA_TYPES = []
EPILOGUE = ["globalThis._ofXmlAttribute_wrap = wrap;",
            "globalThis._ofXmlAttribute_id = XmlAttribute.idOf;", "delete XmlAttribute.idOf;"]


def policy(f):
    if f["js"] == "constructor":
        return "skip: attributes belong to an element, use setAttribute"
    if f["name"].startswith("operator"):
        return "skip: C++ operator, use set, missing attributes are null"
    if f["name"] == "set":
        f["result"] = "void"
    elif "Attribute" in f["result"]:
        f["result"] = "attribute?"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base in ("T", "std::string"):
        value = base == "T"
        return Argument(VALUE if value else "string", f"{'isValue' if value else 'isText'}({var})", [f"text({var})"],
                        f"fromJS<std::string>(v[{offset}])")
    return None


def check(f, param, var):
    return f"isTag({var})" if f["name"] == "setName" else ""


def before(f):
    return []


def after(f):
    return []


render = objects.render
