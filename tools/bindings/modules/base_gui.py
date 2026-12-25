"""Object adapter for ofxBaseGui, the base class of all controls."""
from emitters import objects
from model import Argument

NAME = "BaseGui"
CPP = "ofxBaseGui"
TS = "OfxBaseGui"
HEADER = "addons/ofxGui/src/ofxBaseGui.h"
CLASS = "ofxBaseGui"
TARGET = "ofx.BaseGui"
VERTEX = "glm::vec3"
STORE = "ofxChocGui::Store"
CLONE = False
INCLUDES = ("guiAccess.h",)
STORES = (("ofxChocParameters::Parameter", "parameters"), ("ofxChocParameters::Group", "groups"))
RESULTS = {"ofColor": ("OfColor", "asColor", 'const ofColor c = {};\nreturn choc::value::createObject("", "r", int(c.r), "g", int(c.g), "b", int(c.b), "a", int(c.a));'),
           "glm::vec3": ("OfVec3", "asVec3", "return pointValue({});")}

PRELUDE = """const isName = v => typeof v === "string" && !v.includes("\\0");
globalThis._ofxGui_isFile = v => isName(v) && /\\.(json|xml)$/i.test(v);""".split("\n")
EXTRA_NATIVE = [line for target, count, body in (
    ("parameter", 1, ["auto& p = object(store, v[0]).getParameter();",
                      'if (ofxChocParameters::kindOf(p) == "unknown") return {};',
                      "return ofxChocParameters::Objects{ parameters, groups }.wrap(p);"]),
    ("parent", 1, ["auto* parent = object(store, v[0]).getParent();", "return store.share(int(numVal(v[0])), parent);"]),
    ("saveXml", 2, ["return toJS(ofxChocGui::saveXml(object(store, v[0]), fromJS<std::string>(v[1])));"]),
    ("loadXml", 2, ["return toJS(ofxChocGui::loadXml(object(store, v[0]), fromJS<std::string>(v[1])));"]),
) for line in objects.register(f"_ofBaseGui_{target}", count, body, ("store", "parameters", "groups"))]

EXTRA_JS = """    getParameter() {
        const found = _ofBaseGui_parameter(this.#id);
        return !found ? null : found.group ? _ofParameterGroup_wrap(found.id) : _ofParameter_wrap(found.id);
    }
    getParent() { return _ofxGui_wrap(_ofBaseGui_parent(this.#id)); }
    saveToFile(path) {
        if (!_ofxGui_isFile(path)) throw new TypeError("Invalid arguments for BaseGui.saveToFile");
        if (/xml$/i.test(path)) return _ofBaseGui_saveXml(this.#id, path);
        const parameter = this.getParameter();
        return parameter !== null && of.bufferToFile(path, JSON.stringify(of.serialize(parameter), null, 4));
    }
    loadFromFile(path) {
        if (!_ofxGui_isFile(path)) throw new TypeError("Invalid arguments for BaseGui.loadFromFile");
        if (/xml$/i.test(path)) return _ofBaseGui_loadXml(this.#id, path);
        const parameter = this.getParameter(), text = parameter && of.File.doesFileExist(path) ? of.stringFromFile(path) : null;
        if (text === null) return false;
        let json = null;
        try { json = JSON.parse(text); } catch (e) {}
        if (!json || typeof json !== "object") {
            console.warn(`No JSON object in ${path}`);
            return false;
        }
        of.deserialize(json, parameter);
        return true;
    }""".split("\n")

EXTRA_TYPES = """  /** The parameter or group behind this control, or null for a part of a vector, rectangle or color. */
  getParameter(): any;
  /** The group that contains this control, or null. */
  getParent(): OfxGuiGroup | null;
  /** Save the values to a .json or .xml file in the data folder. Returns false if that fails. */
  saveToFile(path: string): boolean;
  /** Load values from a .json or .xml file. Returns false if the file is missing or invalid. */
  loadFromFile(path: string): boolean;""".split("\n")

EPILOGUE = """globalThis._ofxGui_key = key;
globalThis._ofxGui_wrap = found => found ? new [ofx.BaseGui, ofx.GuiGroup, ofx.Panel][found.kind](key, found.id) : null;
globalThis._ofxGui_icon = (id, path, saving) => {
    const panel = _ofxGui_wrap({ kind: 2, id });
    if (!(saving ? panel.saveToFile(path) : panel.loadFromFile(path))) console.warn(`Cannot ${saving ? "save" : "load"} ${path}`);
};""".split("\n")

SKIPPED = {
    "saveToFile": "written by hand, the native function cannot read rectangles again",
    "loadFromFile": "written by hand, the native function cannot read rectangles",
    "saveTo": "C++ template, use of.serialize(gui.getParameter())",
    "loadFrom": "C++ template, use of.deserialize(json, gui.getParameter())",
    "getParameter": "written by hand, finds the type",
    "getParent": "written by hand, returns null without parent",
    "setParent": "internal, use GuiGroup.add",
    "setShapeNoNotification": "internal",
    "sizeChangedCB": "internal",
    "registerMouseEvents": "internal, panels receive the events of the window",
    "unregisterMouseEvents": "internal, panels receive the events of the window",
    "setEvents": "native object, panels receive the events of the window",
    "loadFont": "use ofx.guiSetFont",
    "setUseTTF": "use ofx.guiSetFont and ofx.guiSetBitmapFont",
    "enableHiDpi": "use ofx.guiEnableHiResDisplay",
    "disableHiDpi": "use ofx.guiDisableHiResDisplay",
}


def policy(f):
    name = f["name"]
    if f["deprecated"]:
        return "skip: deprecated"
    if f["js"] == "constructor":
        return "skip: abstract class"
    if name.startswith("mouse"):
        return "skip: panels receive the events of the window"
    if name.startswith("setDefault"):
        return "skip: use the functions ofx.guiSet..."
    if name in SKIPPED:
        return "skip: " + SKIPPED[name]
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base == "std::string":
        return Argument("string", f"isName({var})", [var], f"fromJS<std::string>(v[{offset}])")
    return None


def prepare(name):
    return []


def check(f, param, var):
    if param["name"] in ("w", "h"):
        return f"{var} > 0"
    if param["name"] == "r":
        return f"{var}.width > 0 && {var}.height > 0"
    return ""


def before(f):
    return []


def after(f):
    return []


def expression(f, values):
    return f"ofxChocGui::setName(o, {values})" if f["name"] == "setName" else None


def render(module, model, enums):
    cpp, lines = objects.render(module, model, enums)
    return cpp, finish(module, lines)


def finish(module, lines):
    """Without `new`, instanceof needs the members of a function."""
    start = lines.index(f"interface {module.TS}Constructor {{")
    lines[start:start + 1] = [f"interface {module.TS}Constructor extends Function {{", f"  readonly prototype: {module.TS};"]
    return lines
