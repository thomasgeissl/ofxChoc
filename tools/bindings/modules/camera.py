"""Native object adapter for ofCamera. The functions of ofNode are inherited from of.Node."""
from emitters import objects
from model import Argument
from modules import node

NAME = "Camera"
CPP = "ofCamera"
TS = "OfCamera"
HEADER = "3d/ofCamera.h"
CLASS = "ofCamera"
BASE = "Node"
VERTEX = node.VERTEX
STORE = node.STORE
STORED = node.CPP
DIRECT = {}
CLONE = False
INCLUDES = node.INCLUDES
RESULTS = {**node.RESULTS,
           "glm::vec2": ("OfVec2", "asVec2", 'const auto p = {};\nreturn choc::value::createObject("", "x", p.x, "y", p.y);')}

EXTRA_NATIVE = objects.register("_ofCamera_clone", 1, ["return toJS(store.add(std::make_shared<ofCamera>(object(store, v[0]))));"])
PRELUDE = ["const asVec2 = p => new of.Vec2(p.x, p.y);"]
EXTRA_JS = """    clone() { return new Camera(key, _ofCamera_clone(this.#id), this.getParent()); }
    tilt(degrees) { return this.tiltDeg(degrees); }
    pan(degrees) { return this.panDeg(degrees); }
    roll(degrees) { return this.rollDeg(degrees); }
    reset() { return this.resetTransform(); }""".split("\n")
EXTRA_TYPES = ["  /** A copy with the same view and parent. The copy of an EasyCam does not react to the mouse. */",
               "  clone(): OfCamera;",
               "  /** Same as tiltDeg(). */", "  tilt(degrees: number): this;",
               "  /** Same as panDeg(). */", "  pan(degrees: number): this;",
               "  /** Same as rollDeg(). */", "  roll(degrees: number): this;",
               "  /** Same as resetTransform(). For an EasyCam, this also resets the target. */", "  reset(): this;"]


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if f["name"] == "setRenderer":
        return "skip: renderers are not exposed"
    return "native method"


def argument(param, var, offset, enums):
    if param["type"] == "const glm::vec2 &":
        return Argument("{ x: number; y: number }", f"point({var})", [f"{var}.x", f"{var}.y"],
                        f"glm::vec2(fromJS<float>(v[{offset}]), fromJS<float>(v[{offset + 1}]))", "Coordinates", value="glm::vec2({})")
    return node.argument(param, var, offset, enums)


def prepare(name):
    return []


def check(f, param, var):
    return f"{var}.width > 0 && {var}.height > 0" if param["name"] == "viewport" else ""


def require(f, param, i):
    """The checks of the methods that JavaScript calls directly."""
    if param["name"] == "viewport":
        return f"v{i}.width > 0 && v{i}.height > 0"
    raise ValueError(f"No C++ check for {param['name']} of Camera.{f['js']}")


def before(f):
    return []


def after(f):
    return []


def expression(f, values):
    if f["name"] == "getImagePlaneDistance" and not values:
        return "o.getImagePlaneDistance(ofGetCurrentViewport())"  # the native default is an empty viewport
    return None


def replace(f, values):
    if f["name"] == "begin":
        return [f"store.begin(o, int(numVal(v[0])), {values or 'ofGetCurrentViewport()'});", "return {};"]
    if f["name"] == "end":
        return ["(void)o;", "store.end(int(numVal(v[0])));", "return {};"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
