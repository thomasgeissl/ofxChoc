"""Object adapter for ofxGuiGroup. Other functions are inherited from ofx.BaseGui."""
from emitters import objects
from model import Argument
from modules import base_gui

NAME = "GuiGroup"
CPP = "ofxGuiGroup"
TS = "OfxGuiGroup"
HEADER = "addons/ofxGui/src/ofxGuiGroup.h"
CLASS = "ofxGuiGroup"
BASE = "BaseGui"
BASE_KEY = "_ofxGui_key"
BASE_OBJECT = "ofx.BaseGui"
BASE_TS = "OfxBaseGui"
TARGET = "ofx.GuiGroup"
VERTEX = "glm::vec3"
STORE = base_gui.STORE
CLONE = False
INCLUDES = base_gui.INCLUDES
STORES = base_gui.STORES
RESULTS = {"std::vector<std::string>": ("string[]", None, "return ofxChocParameters::strings({});"),
           "ofxBaseGui *": ("any", "_ofxGui_wrap", "return store.share(int(numVal(v[0])), {});")}

PRELUDE = """const isName = v => typeof v === "string" && !v.includes("\\0");
const isGroup = p => p instanceof of.ParameterGroup;
const isItem = p => isGroup(p) || p instanceof of.Parameter;
const idOf = p => isGroup(p) ? _ofParameterGroup_id(p) : _ofParameter_id(p);
const add = (id, name, items, style, valid) => {
    if (!items.every(valid)) throw new TypeError(`Invalid arguments for GuiGroup.${name}`);
    for (const item of items) _ofGuiGroup_add(id, isGroup(item), idOf(item), style);
};""".split("\n")

EXTRA_NATIVE = objects.register("_ofGuiGroup_add", 4, [
    "const ofxChocParameters::Objects objects { parameters, groups };",
    "const auto p = objects.find(v[1], v[2]);",
    "ofxChocGui::add(object(store, v[0]), *p, fromJS<std::string>(v[3]));", "return {};"], ("store", "parameters", "groups"))

EXTRA_JS = """    add(...items) { add(this.#id, "add", items, "", isItem); return this; }
    addLabel(...items) { add(this.#id, "addLabel", items, "label", p => p instanceof of.Parameter); return this; }
    addInputField(...items) { add(this.#id, "addInputField", items, "field", p => p instanceof of.Parameter); return this; }
    addColorPicker(...items) { add(this.#id, "addColorPicker", items, "picker", p => p instanceof of.Parameter); return this; }""".split("\n")

EXTRA_TYPES = """  /** Add controls for parameters and groups, also to the group behind this one. Their names must differ. */
  add(...items: (OfParameter | OfParameterGroup)[]): this;
  /** Show strings that the user cannot change. */
  addLabel(...items: OfParameter<string>[]): this;
  /** Add fields to type numbers, instead of sliders. */
  addInputField(...items: (OfParameter<number> | OfParameter<string>)[]): this;
  /** Add color wheels, instead of sliders. */
  addColorPicker(...items: OfParameter<OfColor>[]): this;""".split("\n")
EPILOGUE = []

SKIPPED = {
    "setup": "groups are created by add(), see Panel.setup",
    "add": "written by hand for several arguments",
    "setValue": "protected",
}


def policy(f):
    name = f["name"]
    if f["deprecated"]:
        return "skip: deprecated"
    if f["js"] == "constructor":
        return "skip: created by add()"
    if f["constant"]:
        return "skip: C++ layout setting"
    if name in ("getIntSlider", "getFloatSlider", "getToggle", "getButton", "getGroup"):
        return "skip: adds a new control if the name is missing, use getControl"
    if name in SKIPPED:
        return "skip: " + SKIPPED[name]
    if name in base_gui.SKIPPED or name.startswith("mouse"):
        return base_gui.policy(f)
    if name == "setPosition":
        return "skip: inherited from ofx.BaseGui"
    if f["result"] == "std::size_t":
        f["result"] = "size_t"
    return "native method"


def argument(param, var, offset, enums):
    if param["type"] == "std::size_t":
        return Argument("number", f"Number.isInteger({var}) && {var} >= 0 && {var} <= 4294967295", [var], f"fromJS<size_t>(v[{offset}])")
    return base_gui.argument(param, var, offset, enums)


prepare, check, before, after = base_gui.prepare, base_gui.check, base_gui.before, base_gui.after


def expression(f, values):
    return f"ofxChocGui::{f['name']}(o)" if f["name"] in ("clear", "minimize", "minimizeAll") else None


render = base_gui.render
