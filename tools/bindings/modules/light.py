"""Native object adapter for ofLight. The functions of ofNode are inherited from of.Node."""
from emitters import objects
from model import Argument
from modules import node

NAME = "Light"
CPP = "ofxChocLights::Light"
TS = "OfLight"
HEADER = "gl/ofLight.h"
CLASS = "ofLight"
BASE = "Node"
VERTEX = node.VERTEX
STORE = node.STORE
CLONE = False  # C++ copies share one light.
INCLUDES = (*node.INCLUDES, "lightAccess.h")
RESULTS = {"ofFloatColor": ("OfColor", "asColor", "return ofxChocLights::value({});")}

EXTRA_NATIVE = [
    *objects.register("_ofLight_clone", 1, ["return toJS(store.add(object(store, v[0]).clone()));"]),
    *objects.register("_ofLight_refresh", 1, ["object(store, v[0]).refresh();", "return {};"]),
]
PRELUDE = []
EXTRA_JS = """    clone() {
        const copy = new Light(key, _ofLight_clone(this.#id)), parent = this.getParent();
        return parent ? copy.setParent(parent) : copy;
    }
    setParent(...a) { super.setParent(...a); _ofLight_refresh(this.#id); return this; }
    clearParent(...a) { super.clearParent(...a); _ofLight_refresh(this.#id); return this; }
    #shadow;
    getShadow() { return this.#shadow ??= _ofShadow_of(this); }
    renderShadow(draw) {
        if (typeof draw !== "function") throw new TypeError("Invalid arguments for Light.renderShadow");
        const passes = this.shouldRenderShadowDepthPass() ? this.getNumShadowDepthPasses() : 0;
        for (let i = 0; i < passes; i++) {
            this.beginShadowDepthPass(i);
            try { draw(); } finally { this.endShadowDepthPass(i); }
        }
        return this;
    }
    static #expose = globalThis._ofLight_id = light => light.#id;""".split("\n")
EXTRA_TYPES = ["  /** Another light with the same settings, transform and parent. */", "  clone(): OfLight;",
               "  /** The settings of the shadow, which is off by default. */", "  getShadow(): OfShadow;",
               "  /** Calls draw() for every pass of the depth map, or not at all if there is no shadow. */",
               "  renderShadow(draw: () => void): this;"]


def color(var, offset):
    """A color with fractions, and with values above 255 for bright lights."""
    slots = ", ".join(f"v[{offset + i}]" for i in range(4))
    return Argument("{ r: number; g: number; b: number; a?: number }", f"color({var})",
                    [f"{var}.r", f"{var}.g", f"{var}.b", f"{var}.a ?? 255"], f"ofxChocLights::color({slots})")


def policy(f):
    if f["name"] == "getShadow":
        return "skip: written by hand"
    return "native method"


def argument(param, var, offset, enums):
    if "ofFloatColor" in param["type"]:
        return color(var, offset)
    if param["type"] == "GLenum":
        return Argument("number", f"[0, 1, 2, 3, 4, 5].includes({var})", [var], f"fromJS<int>(v[{offset}])")
    return None


def prepare(name):
    return []


def check(f, param, var):
    if f["name"] == "setAreaLight":
        return f"{var} > 0"
    if param["name"] == "spotCutOff":
        return f"{var} >= 0 && {var} <= 90"
    if param["name"] == "exponent":
        return f"{var} >= 0 && {var} <= 128"
    if f["name"] == "setAttenuation":
        return f"{var} >= 0"
    return ""


def before(f):
    # Lights with a shadow allocate another depth map, which binds the framebuffer of the window.
    changes = ("setPointLight", "setDirectional", "setSpotlight", "setAreaLight")
    return ["const ofxChocGLStateScope state;"] if f["name"] in changes else []


def after(f):
    return []


def render(module, model, enums):
    return objects.render(module, model, enums)
