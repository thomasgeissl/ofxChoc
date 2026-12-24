"""Native object adapter for ofPolyline."""
from emitters import objects

NAME = "Polyline"
CPP = "ofPolyline"
TS = "OfPolyline"
HEADER = "graphics/ofPolyline.h"
CLASS = "ofPolyline_"
VERTEX = "ofPolyline::VertexType"
RESOLUTIONS = ("circleResolution", "curveResolution")
# Replaces the mutable operator[]. The store lookup comes from the emitter.
EXTRA_NATIVE = objects.register("_ofPolyline_setVertex", 5, [
    "object(store, v[0])[fromJS<int>(v[1])] =",
    "    ofPolyline::VertexType(fromJS<float>(v[2]), fromJS<float>(v[3]), fromJS<float>(v[4]));",
    "return {};"])
EXTRA_JS = """    setVertex(i, p) {
        if (!Number.isInteger(i) || i < 0 || i >= this.size() || !point(p))
            throw new TypeError("Invalid arguments for Polyline.setVertex");
        _ofPolyline_setVertex(this.#id, i, p.x, p.y, p.z ?? 0);
        return this;
    }
    *[Symbol.iterator]() { yield* this.getVertices(); }""".split("\n")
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


def before(f):
    # The native function reads the first vertex unconditionally.
    return ["if (o.size() == 0) return toJS(false);"] if f["name"] == "inside" else []


def after(f):
    # The native function leaves cached lengths and tangents stale.
    return ["o.flagHasChanged();"] if f["name"] == "simplify" else []


def render(module, model, enums):
    return objects.render(module, model, enums)
