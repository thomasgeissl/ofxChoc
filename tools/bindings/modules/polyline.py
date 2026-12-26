"""Native object adapter for ofPolyline."""
from emitters import objects

NAME = "Polyline"
CPP = "ofPolyline"
TS = "OfPolyline"
HEADER = "graphics/ofPolyline.h"
CLASS = "ofPolyline_"
VERTEX = "ofPolyline::VertexType"
RESOLUTIONS = ("circleResolution", "curveResolution")
HELPERS = """inline void checkLength(const ofPolyline& o) {
    if (!std::isfinite(o.getPerimeter())) throw std::runtime_error("The points of the Polyline are too far apart to measure its length");
}""".split("\n")
DIRECT = {}
# Replaces the mutable operator[].
DIRECT_NATIVE = """inline js::JSValue setVertex_(const Object<ofPolyline>& self, Arguments& a) {
    Integer i;
    Coordinates p;
    if (a.size < 2 || !a.read(0, i) || !a.read(1, p)) return a.invalid("Polyline.setVertex");
    auto& o = self.get();
    if (i < 0 || size_t(i) >= o.size()) return a.invalid("Polyline.setVertex");
    o[i] = p;
    return a.undefined();
}""".split("\n")
EXTRA_DIRECT = {"setVertex": "direct::setVertex_"}
EXTRA_NATIVE = []
EXTRA_JS = ["    *[Symbol.iterator]() { yield* this.getVertices(); }"]
# Lets other modules return polylines.
EPILOGUE = ["globalThis._ofPolyline_wrap = wrap;"]
EXTRA_TYPES = ["  setVertex(index: number, p: { x: number; y: number; z?: number }): this;",
               "  [Symbol.iterator](): IterableIterator<OfVec3>;"]


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if "iterator" in f["result"]:
        return "skip: polylines are iterable in JavaScript"
    if "T *" in f["signature"]:
        return "skip: raw pointer"
    if f["name"].startswith("operator") or f["name"] == "getVertices":
        if not f["signature"].endswith("const"):
            return "skip: mutable reference, use setVertex" if f["name"] == "operator[]" else "skip: mutable reference"
        if f["name"] == "operator[]":
            f["js"] = "getVertex"
            return "index accessor"
    if f["name"] == "inside" and f["static"]:
        return "skip: use the instance method"
    if any("glm::vec2" in p["type"] for p in f["params"]):
        return "skip: the 3D overload accepts 2D points"
    if f["name"] in ("arc", "arcNegative") and [p["name"] for p in f["params"][:3]] == ["x", "y", "z"]:
        # Seven numbers could also mean x, y and a resolution. C++ tells them
        # apart by int and float, which JavaScript cannot.
        f["params"][-1]["optional"] = False
        return "native method with explicit resolution"
    return "native method"


def check(f, param, var):
    name = param["name"]
    if name in RESOLUTIONS:
        return f"{var} > 0"
    if f["js"] == "getVertex" and name == "index":
        return f"{var} >= 0 && {var} < this.size()"
    if f["name"] == "insertVertex" and name == "index":
        return f"{var} >= 0 && {var} <= this.size()"
    if name == "findex":
        return f"Math.abs({var}) < 2147483647"
    if name == "axis":
        return f"Math.hypot({var}.x, {var}.y, {var}.z ?? 0) > 0"
    # Steps that are tiny or negative relative to the length never terminate.
    if name == "spacing":
        return f"({var} === 0 || {var} > 0 && this.getPerimeter() / {var} <= 1e6)"
    if name == "count":
        return f"{var} <= 1e6"
    return ""


def require(f, param, i):
    """The checks of the methods that JavaScript calls directly."""
    name = param["name"]
    if name in RESOLUTIONS:
        return f"v{i} > 0"
    if f["js"] == "getVertex" and name == "index":
        return f"v{i} >= 0 && size_t(v{i}) < o.size()"
    if f["name"] == "insertVertex" and name == "index":
        return f"v{i} >= 0 && size_t(v{i}) <= o.size()"
    if name == "findex":
        return f"std::abs(v{i}) < 2147483647.f"
    if name == "axis":
        return f"std::hypot(v{i}.x, v{i}.y, v{i}.z) > 0"
    raise ValueError(f"No C++ check for {name} of Polyline.{f['js']}")


def before(f):
    # The native function never ends if the length overflows a float.
    return ["checkLength(o);"] if f["name"] == "getResampledByCount" else []


def expression(f, values):
    if f["name"] == "inside":
        return f"o.size() > 0 && o.inside({values})"  # the native function reads the first vertex unconditionally
    # The functions for mutable references mark the polyline as changed.
    if f["js"] == "getVertex":
        return f"std::as_const(o)[{values}]"
    if f["name"] == "getVertices":
        return "std::as_const(o).getVertices()"
    return None


def after(f):
    # The native function leaves cached lengths and tangents stale.
    return ["o.flagHasChanged();"] if f["name"] == "simplify" else []


def render(module, model, enums):
    return objects.render(module, model, enums)
