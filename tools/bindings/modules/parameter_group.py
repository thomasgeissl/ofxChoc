"""Object adapter for ofParameterGroup."""
from emitters import objects
from model import Argument
from modules import parameter

NAME = "ParameterGroup"
CPP = "ofxChocParameters::Group"
TS = "OfParameterGroup"
HEADER = "types/ofParameter.h"
CLASS = "ofParameterGroup"
INHERITED = ("ofAbstractParameter",)
TARGET = "of.ParameterGroup"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies refer to the same group.
INCLUDES = ("parameterAccess.h",)
RESULTS = {"std::vector<std::string>": parameter.NAMES}
ITEM = "OfParameter | OfParameterGroup"

PRELUDE = """let groupId;
const isName = v => typeof v === "string" && !v.includes("\\0");
const isGroup = p => p instanceof ParameterGroup;
const idOf = p => isGroup(p) ? groupId(p) : _ofParameter_id(p);
const isItem = p => isGroup(p) || p instanceof of.Parameter;""".split("\n")

EXTRA_NATIVE = objects.register("_ofParameterGroup_create", 1,
                                ["return toJS(store.add(std::make_shared<ofxChocParameters::Group>(fromJS<std::string>(v[0]))));"])
CREATE = """    const [name = "", ...items] = a;
    if (isName(name) && items.every(isItem)) {
        const id = _ofParameterGroup_create(name);
        try { for (const item of items) _ofParameterGroup_add(id, isGroup(item), idOf(item)); }
        catch (e) { _ofParameterGroup_destroy(id); throw e; }
        return id;
    }""".split("\n")

EXTRA_JS = """    static idOf(group) { return group.#id; }
    add(...items) {
        if (!items.every(isItem)) throw new TypeError("Invalid arguments for ParameterGroup.add");
        for (const item of items) _ofParameterGroup_add(this.#id, isGroup(item), idOf(item));
        return this;
    }
    get(item) {
        if (!isName(item) && !Number.isInteger(item)) throw new TypeError("Invalid arguments for ParameterGroup.get");
        const found = _ofParameterGroup_item(this.#id, typeof item === "string" ? this.getPosition(item) : item);
        return !found ? null : found.group ? wrap(found.id) : _ofParameter_wrap(found.id);
    }
    [Symbol.iterator]() { return Array.from({ length: this.size() }, (_, i) => this.get(i))[Symbol.iterator](); }
    addListener(listener) {
        if (typeof listener !== "function") throw new TypeError("Invalid arguments for ParameterGroup.addListener");
        _ofParameter_listener.add(this, true, this.#id, listener);
        return this;
    }
    removeListener(listener) {
        _ofParameter_listener.remove(true, this.#id, listener);
        return this;
    }""".split("\n")

EXTRA_TYPES = f"""  /** Add parameters and other groups. Their names must differ. */
  add(...items: ({ITEM})[]): this;
  remove(item: {ITEM}): this;
  /** Get a parameter or group by name or position, or null. */
  get(item: string | number): any;
  [Symbol.iterator](): Iterator<{ITEM}>;
  /** Call a function after every change of a parameter in this group or a group inside it. */
  addListener(listener: (parameter: OfParameter, group: OfParameterGroup) => void): this;
  removeListener(listener: (parameter: OfParameter, group: OfParameterGroup) => void): this;""".split("\n")

EPILOGUE = """globalThis._ofParameterGroup_wrap = wrap;
groupId = globalThis._ofParameterGroup_id = ParameterGroup.idOf;
delete ParameterGroup.idOf;
const save = (json, item) => {
    if (!item.isSerializable()) return;
    const value = isGroup(item) ? {} : item.toString();
    if (isGroup(item)) for (const child of item) save(value, child);
    json[item.getEscapedName() || "UnknownName"] = value;
};
const load = (json, item) => {
    const name = item.getEscapedName() || "UnknownName";
    if (!json || typeof json !== "object" || !Object.prototype.hasOwnProperty.call(json, name) || !item.isSerializable()) return;
    const value = json[name];
    if (isGroup(item)) {
        for (const child of item) load(value, child);
        return;
    }
    // One bad value should not stop the others from loading.
    try { typeof value === "string" ? item.fromString(value) : item.set(value); }
    catch (e) { console.warn(`Cannot load parameter ${name}: ${e.message}`); }
};
of.serialize = item => {
    if (!isItem(item)) throw new TypeError("Invalid arguments for of.serialize");
    const json = {};
    save(json, item);
    return json;
};
of.deserialize = (json, item) => {
    if (!isItem(item) || !json || typeof json !== "object") throw new TypeError("Invalid arguments for of.deserialize");
    load(json, item);
};""".split("\n")

SKIPPED = {
    "add": "written by hand for several arguments",
    "get": "written by hand, finds the type and returns null for missing names",
    "parameterChangedE": "native event, use addListener",
    "front": "undefined for empty groups, use get",
    "back": "undefined for empty groups, use get",
    "fromString": "not implemented in openFrameworks, use of.deserialize",
    "getIsReadOnly": "declared but not implemented in openFrameworks",
    "getFirstParent": "private",
}


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if f["js"] == "constructor":
        return "skip: written by hand for several arguments"
    if name.startswith("operator"):
        return "skip: C++ operator, use get"
    if name in ("begin", "end", "rbegin", "rend"):
        return "skip: C++ iterator, use for...of"
    if name.startswith("cast") or name == "isOfType":
        return "skip: C++ cast, use valueType"
    if name.startswith("get") and ("ofParameter<" in f["result"] or "ofReadOnlyParameter<" in f["result"] or name == "getGroup"):
        return "skip: undefined for the wrong type, use get"
    if name == "remove" and "ofAbstractParameter" in sig:
        return "skip: written by hand for both kinds of objects"
    if name in SKIPPED or name in parameter.SKIPPED and name != "toString":
        return "skip: " + (SKIPPED.get(name) or parameter.SKIPPED[name])
    if f["result"] == "std::size_t":
        f["result"] = "size_t"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base == "std::size_t":
        return Argument("number", f"Number.isInteger({var}) && {var} >= 0 && {var} < this.size()", [var], f"fromJS<size_t>(v[{offset}])")
    if base == "std::string":
        return Argument("string", f"isName({var})", [var], f"fromJS<std::string>(v[{offset}])")
    if base == "ofAbstractParameter":
        return Argument(TS, f"isGroup({var})", [f"{var}.#id"], f"object(store, v[{offset}])")
    return None


def prepare(name):
    if name == "remove":
        return ["if (a.length === 1 && isItem(a[0])) {", "    _ofParameterGroup_removeItem(this.#id, isGroup(a[0]), idOf(a[0]));", "    return this;", "}"]
    return []


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    cpp, lines = objects.render(module, model, enums)
    lines[-1:] = [f"  new(name?: string, ...items: ({ITEM})[]): OfParameterGroup;", "}"]
    return cpp, lines
