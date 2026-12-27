"""Native object adapter for ofEasyCam. Other functions are inherited from of.Camera and of.Node."""
from emitters import objects
from model import Argument
from modules import node

NAME = "EasyCam"
CPP = "ofxChocNodes::EasyCam"
TS = "OfEasyCam"
HEADER = "3d/ofEasyCam.h"
CLASS = "ofEasyCam"
BASE = "Camera"
VERTEX = node.VERTEX
STORE = node.STORE
STORED = node.CPP
DIRECT = {}
CLONE = False
INCLUDES = node.INCLUDES
RESULTS = {**node.RESULTS,
           "char": ("string", None, "return toJS(std::string(1, {}));"),
           "const ofNode &": ("OfNode", "asNode", "return toJS(store.add(std::make_shared<ofNode>({})));")}
TRANSFORMS = ("NONE", "ROTATE", "TRANSLATE_XY", "TRANSLATE_Z", "SCALE")

EXTRA_NATIVE = []
PRELUDE = ["const asNode = id => new of.Node(key, id);",
           "const isInt = v => Number.isInteger(v) && v >= -1 && v <= 2147483647;"]
EXTRA_JS = []
EXTRA_TYPES = []
EPILOGUE = [f"Object.assign(EasyCam, {{ {', '.join(f'TRANSFORM_{k}: {i}' for i, k in enumerate(TRANSFORMS))} }});"]


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name == "begin":
        return "skip: inherited from of.Camera"
    if name == "setEvents":
        return "skip: uses the events of the window"
    if name == "hasInteraction" and "TransformType" not in sig:
        return "skip: numbers cannot be told apart from the other overload"
    return "native method"


def argument(param, var, offset, enums):
    slot = f"v[{offset}]"
    if param["type"] == "TransformType":
        return Argument("0 | 1 | 2 | 3 | 4", f"[0, 1, 2, 3, 4].includes({var})", [var], f"ofEasyCam::TransformType(fromJS<int>({slot}))")
    if param["type"] == "char":
        return Argument("string", f'typeof {var} === "string" && /^[\\x20-\\x7e]$/.test({var})', [f"{var}.charCodeAt(0)"], f"char(fromJS<int>({slot}))")
    if param["type"] == "int":
        return Argument("number", f"isInt({var})", [var], f"fromJS<int>({slot})")
    if param["type"] == "ofNode &":
        # The native target is a copy of the node that breaks when the parent of the node is destroyed.
        arg = node.argument(param, var, offset, enums)
        arg.cpp += ".getGlobalPosition()"
        arg.value += ".getGlobalPosition()"
        return arg
    return node.argument(param, var, offset, enums)


def prepare(name):
    return []


def check(f, param, var):
    if f["name"] == "setDistance":
        return f"{var} > 0"
    if param["name"] == "controlArea":
        return f"{var}.width > 0 && {var}.height > 0"
    return ""


def require(f, param, i):
    """The checks of the methods that JavaScript calls directly."""
    if f["name"] == "setDistance":
        return f"v{i} > 0"
    if param["name"] == "controlArea":
        return f"v{i}.width > 0 && v{i}.height > 0"
    raise ValueError(f"No C++ check for {param['name']} of EasyCam.{f['js']}")


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    static = objects.render(module, model, enums)
    lines = static[1]
    lines[-1:] = [*(f"  readonly TRANSFORM_{k}: {i};" for i, k in enumerate(TRANSFORMS)), "}"]
    return static
