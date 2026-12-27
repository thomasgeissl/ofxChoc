"""Object adapter for ofxPanel. Other functions are inherited from ofx.GuiGroup and ofx.BaseGui."""
from emitters import objects
from modules import base_gui

NAME = "Panel"
CPP = "ofxPanel"
TS = "OfxPanel"
HEADER = "addons/ofxGui/src/ofxPanel.h"
CLASS = "ofxPanel"
BASE = "GuiGroup"
BASE_KEY = "_ofxGui_key"
BASE_OBJECT = "ofx.GuiGroup"
BASE_TS = "OfxGuiGroup"
TARGET = "ofx.Panel"
VERTEX = "glm::vec3"
STORE = base_gui.STORE
CLONE = False
INCLUDES = base_gui.INCLUDES
STORES = (("ofxChocParameters::Group", "groups"),)

PRELUDE = """const isName = v => typeof v === "string" && !v.includes("\\0");
const isGroup = p => p instanceof of.ParameterGroup;
const setup = (id, a, name) => {
    const [group = "", path = "settings.json", x = 10, y = 10] = a;
    if (a.length > 4 || !(isGroup(group) || isName(group)) || !_ofxGui_isFile(path) || !Number.isFinite(x) || !Number.isFinite(y))
        throw new TypeError(`Invalid arguments for ${name}`);
    _ofPanel_setup(id, isGroup(group) ? _ofParameterGroup_id(group) : -1, isGroup(group) ? "" : group, path, x, y);
};""".split("\n")
CREATE = """    const id = _ofPanel_create();
    try { setup(id, a, "Panel"); }
    catch (e) { _ofBaseGui_destroy(id); throw e; }
    return id;""".split("\n")

EXTRA_NATIVE = [
    *objects.register("_ofPanel_create", 0, ["return toJS(store.createPanel());"]),
    *objects.register("_ofPanel_setup", 6, [
        "auto* group = groups.get(int(numVal(v[1], -1)));",
        'if (!group && numVal(v[1], -1) >= 0) throw std::runtime_error("ParameterGroup was destroyed");',
        "ofxChocGui::setup(object(store, v[0]), group ? *group->reference : ofParameterGroup(fromJS<std::string>(v[2])),",
        "                  fromJS<std::string>(v[3]), fromJS<float>(v[4]), fromJS<float>(v[5]));", "return {};"], ("store", "groups")),
]
EXTRA_JS = """    setup(...a) {
        setup(this.#id, a, "Panel.setup");
        return this;
    }""".split("\n")
ARGUMENTS = "nameOrGroup?: string | OfParameterGroup, filename?: string, x?: number, y?: number"
EXTRA_TYPES = f"""  /** Replace all controls. The icons in the header load and save the .json or .xml file. */
  setup({ARGUMENTS}): this;""".split("\n")
EPILOGUE = []


def policy(f):
    if f["name"] == "setup" or f["js"] == "constructor":
        return "skip: written by hand for names and groups"
    return base_gui.policy(f)


argument, prepare, check, before, after = base_gui.argument, base_gui.prepare, base_gui.check, base_gui.before, base_gui.after


def render(module, model, enums):
    cpp, lines = objects.render(module, model, enums)
    lines[-1:] = [f"  new({ARGUMENTS}): OfxPanel;", "}"]
    return cpp, lines
