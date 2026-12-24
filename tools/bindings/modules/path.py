"""Native object adapter for ofPath."""
from emitters import objects
from modules import polyline

NAME = "Path"
CPP = "ofPath"
TS = "OfPath"
HEADER = "graphics/ofPath.h"
CLASS = "ofPath"
VERTEX = "glm::vec3"
STORES = (("ofPolyline", "polylines"), ("ofMesh", "meshes"))
EXTRA_NATIVE = EXTRA_JS = EXTRA_TYPES = ()
PRELUDE = """const asPolylines = ids => ids.map(_ofPolyline_wrap);
const asMesh = id => {
    const mesh = Object.create(Mesh.prototype);
    mesh._id = id;
    mesh._owner = _ofxChoc_own("mesh", id);
    return mesh;
};""".split("\n")
# Toggling the fill is the public way to request a new tessellation.
RETESSELLATE = ["o.setFilled(!o.isFilled());", "o.setFilled(!o.isFilled());"]


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if any("glm::vec2" in p["type"] for p in f["params"]):
        return "skip: the 3D overload accepts 2D points"
    if f["name"] in ("setMode", "getMode"):
        return "skip: paths always record commands"
    if f["name"] == "getCommands":
        return "skip: native command references"
    if f["name"] == "setStrokeWidth" and f["signature"].endswith("const"):
        return "skip: duplicate const overload"
    return "native method"


def check(f, param, var):
    if param["name"] == "hex":
        return f"{var} >= 0 && {var} <= 0xffffff"
    return polyline.check(f, param, var)


def before(f):
    if f["name"] == "close":
        # Without an open subpath the native function reads an uninitialized point.
        return ["const auto& commands = std::as_const(o).getCommands();",
                "if (commands.empty() || commands.back().type == ofPath::Command::close) return {};"]
    if f["name"] == "setCircleResolution":
        return ["const int previous = o.getCircleResolution();"]
    if f["name"] == "setStrokeWidth":
        return ["const bool outlined = o.hasOutline();"]
    return []


def after(f):
    # These native functions leave generated outlines or triangles stale.
    if f["name"] == "setCircleResolution":
        return ["if (o.getCircleResolution() != previous) o.getCommands(); // flags the shape as changed"]
    if f["name"] == "setStrokeWidth":
        return ["if (o.hasOutline() != outlined) {", *("    " + x for x in RETESSELLATE), "}"]
    return RETESSELLATE if f["name"] == "simplify" else []


def render(module, model, enums):
    return objects.render(module, model, enums)
