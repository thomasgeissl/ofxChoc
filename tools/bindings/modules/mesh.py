"""Native object adapter for ofMesh."""
import re

from emitters import objects
from model import Argument

NAME = "Mesh"
CPP = "ofMesh"
TS = "OfMesh"
HEADER = "3d/ofMesh.h"
CLASS = "ofMesh_"
VERTEX = "glm::vec3"
TEMPLATE = {"V": "glm::vec3", "N": "glm::vec3", "C": "ofFloatColor", "T": "glm::vec2"}
PLURALS = {"Vertex": "Vertices", "Normal": "Normals", "Color": "Colors", "TexCoord": "TexCoords", "Index": "Indices"}
# Smaller values divide by zero or never terminate. Larger ones exhaust memory.
LIMITS = {"columns": (2, 4096), "rows": (2, 4096), "res": (1, 4096), "iterations": (0, 8),
          "radiusSegments": (1, 4096), "heightSegments": (0, 4096), "numCapSegments": (0, 4096),
          "capSegments": (0, 4096), "resX": (0, 4096), "resY": (0, 4096), "resZ": (0, 4096)}

HELPERS = """// Colors cross the bridge as 0 to 255 components and keep fractions.
inline ofFloatColor color(double r, double g, double b, double a) {
    return ofFloatColor(float(r / 255), float(g / 255), float(b / 255), float(a / 255));
}
inline int channel(float c) { return int(std::lround(glm::clamp(c, 0.f, 1.f) * 255.f)); }
inline ofIndexType toIndex(double i) {
    if (!(i >= 0 && i <= double(std::numeric_limits<ofIndexType>::max())))
        throw std::out_of_range("Mesh index is too large for this platform");
    return ofIndexType(i);
}
inline double item(const choc::value::Value* v, size_t i) { return (*v)[uint32_t(i)].getWithDefault<double>(0); }
inline size_t count(const choc::value::Value* v, uint32_t size) {
    if (!v || !v->isArray() || v->size() % size) throw std::invalid_argument("Expected a flat array");
    return v->size() / size;
}
inline std::vector<glm::vec2> texCoords(const choc::value::Value* v) {
    std::vector<glm::vec2> result(count(v, 2));
    for (size_t i = 0; i < result.size(); ++i) result[i] = { float(item(v, i * 2)), float(item(v, i * 2 + 1)) };
    return result;
}
inline std::vector<ofFloatColor> colors(const choc::value::Value* v) {
    std::vector<ofFloatColor> result(count(v, 4));
    for (size_t i = 0; i < result.size(); ++i)
        result[i] = color(item(v, i * 4), item(v, i * 4 + 1), item(v, i * 4 + 2), item(v, i * 4 + 3));
    return result;
}
inline std::vector<ofIndexType> indices(const choc::value::Value* v) {
    std::vector<ofIndexType> result(count(v, 1));
    for (size_t i = 0; i < result.size(); ++i) result[i] = toIndex(item(v, i));
    return result;
}
inline std::vector<ofIndexType> indices(const std::vector<uint32_t>& v) {
    std::vector<ofIndexType> result(v.size());
    std::transform(v.begin(), v.end(), result.begin(), toIndex);
    return result;
}
// The native functions below read these arrays without checking bounds.
inline void checkIndices(const ofMesh& o) {
    for (auto i : o.getIndices())
        if (i >= o.getNumVertices()) throw std::runtime_error("Mesh indices refer to missing vertices");
}
inline void checkAttributes(const ofMesh& o) {
    const auto n = o.getNumVertices();
    if ((o.hasNormals() && o.getNumNormals() < n) || (o.hasColors() && o.getNumColors() < n)
        || (o.hasTexCoords() && o.getNumTexCoords() < n))
        throw std::runtime_error("Mesh has fewer normals, colors or texture coordinates than vertices");
}
inline void requireIndices(const ofMesh& o) {
    if (o.hasVertices() && !o.hasIndices())
        throw std::runtime_error("Mesh has no indices, call setupIndicesAuto() first");
    checkIndices(o);
}
inline void requireTriangles(const ofMesh& o) {
    requireIndices(o);
    if (o.getNumIndices() % 3) throw std::runtime_error("Mesh needs three indices per triangle");
}
inline void draw(const ofMesh& o, ofPolyRenderMode type) {
    checkIndices(o);
    const auto n = o.getNumVertices();
    if (!n) return;
    if (o.getMode() == OF_PRIMITIVE_LINES && (o.hasIndices() ? o.getNumIndices() : n) % 2) {
        // The line renderer writes past its buffers for an unpaired last point.
        ofMesh paired = o;
        if (o.hasIndices()) {
            paired.getIndices().pop_back();
            if (!paired.hasIndices()) return;
        } else {
            paired.getVertices().resize(n - 1);
            if (o.getNumColors() >= n) paired.getColors().resize(n - 1);
            if (o.getNumNormals() >= n) paired.getNormals().resize(n - 1);
            if (o.getNumTexCoords() >= n) paired.getTexCoords().resize(n - 1);
        }
        draw(paired, type);
        return;
    }
    // Attributes shorter than the vertices would be read out of bounds.
    ofGetCurrentRenderer()->draw(o, type, o.usingColors() && o.getNumColors() >= n,
        o.usingTextures() && o.getNumTexCoords() >= n, o.usingNormals() && o.getNumNormals() >= n);
}""".split("\n")

# C++ versions of prepare().
DIRECT = {
    "addVertex": """if (a.size == 2 || a.size == 3) {
    Coordinates p;
    if (!a.read(0, p.x) || !a.read(1, p.y) || (a.size == 3 && !a.isUndefined(2) && !a.read(2, p.z))) return a.invalid("Mesh.addVertex");
    self.get().addVertex(p);
    return a.undefined();
}""".split("\n"),
    "addNormal": """if (a.size == 2 || a.size == 3) {
    Coordinates p { 0, 0, 1 };
    if (!a.read(0, p.x) || !a.read(1, p.y) || (a.size == 3 && !a.isMissing(2) && !a.read(2, p.z))) return a.invalid("Mesh.addNormal");
    self.get().addNormal(p);
    return a.undefined();
}""".split("\n"),
    "addTexCoord": """if (a.size == 2) {
    Coordinates p;
    if (!a.read(0, p.x) || !a.read(1, p.y)) return a.invalid("Mesh.addTexCoord");
    self.get().addTexCoord(p);
    return a.undefined();
}""".split("\n"),
    "addColor": """if (a.size == 3 || a.size == 4) {
    Channels c;
    const bool valid = a.multiply(0, 255, c.r) && a.multiply(1, 255, c.g) && a.multiply(2, 255, c.b);
    if (!valid || (a.size == 4 && !a.isMissing(3) && !a.multiply(3, 255, c.a))) return a.invalid("Mesh.addColor");
    self.get().addColor(c);
    return a.undefined();
}""".split("\n"),
}
DATA = {"Vertex": ("glm::vec3", 3), "Normal": ("glm::vec3", 3), "Color": ("ofFloatColor", 4), "TexCoord": ("glm::vec2", 2)}
DIRECT_NATIVE = """// The functions for whole typed arrays. A mesh keeps its data like a Float32Array.
template <typename T>
Elements<float> elements(const std::vector<T>& items) {
    return { reinterpret_cast<const float*>(items.data()), items.size() * sizeof(T) / sizeof(float) };
}
template <int channels, typename T>
bool replace(std::vector<T>& items, const Elements<float>& data) {
    static_assert(sizeof(T) == channels * sizeof(float));
    if (data.size % channels) return false;
    items.resize(data.size / channels);
    if (data.size) std::memcpy(static_cast<void*>(items.data()), data.data, data.size * sizeof(float));
    return true;
}""".split("\n")
for one, (kind, channels) in DATA.items():
    many = PLURALS[one]
    DIRECT_NATIVE += f"""inline js::JSValue get{one}Data_(const Object<ofMesh>& self, Arguments& a) {{
    if (a.size) return a.invalid("Mesh.get{one}Data");
    const ofMesh& o = self.get();
    return a.result(elements(o.get{many}()));
}}
inline js::JSValue set{one}Data_(const Object<ofMesh>& self, Arguments& a) {{
    Elements<float> data;
    if (a.size != 1 || !a.read(0, data) || !replace<{channels}>(self.get().get{many}(), data)) return a.invalid("Mesh.set{one}Data");
    return a.undefined();
}}""".split("\n")
DIRECT_NATIVE += """inline js::JSValue getIndexData_(const Object<ofMesh>& self, Arguments& a) {
    if (a.size) return a.invalid("Mesh.getIndexData");
    const ofMesh& o = self.get();
    const std::vector<uint32_t> data(o.getIndices().begin(), o.getIndices().end()); // indices have 16 bits with OpenGL ES
    return a.result(Elements<uint32_t> { data.data(), data.size() });
}
inline js::JSValue setIndexData_(const Object<ofMesh>& self, Arguments& a) {
    Elements<uint32_t> data;
    if (a.size != 1 || !a.read(0, data)) return a.invalid("Mesh.setIndexData");
    std::vector<ofIndexType> indices(data.size);
    std::transform(data.data, data.data + data.size, indices.begin(), toIndex);
    self.get().getIndices() = std::move(indices);
    return a.undefined();
}""".split("\n")
EXTRA_DIRECT = {f"{verb}{one}Data": f"direct::{verb}{one}Data_" for one in PLURALS for verb in ("get", "set")}

PRELUDE = """const modes = { triangles: 0, triangle_strip: 1, triangle_fan: 2, lines: 3, line_strip: 4, line_loop: 5, points: 6 };
const mode = m => typeof m === "string" ? modes[m] : m;
const isIndex = i => Number.isInteger(i) && i >= 0 && i <= 4294967295;
const list = (a, test) => Array.isArray(a) && Array.from(a).every(test);
const asVec2 = p => new of.Vec2(p.x, p.y);
const asTexCoords = p => {
    const result = [];
    for (let i = 0; i < p.length; i += 2) result.push(new of.Vec2(p[i], p[i+1]));
    return result;
};
const asColors = c => {
    const result = [];
    for (let i = 0; i < c.length; i += 4) result.push(new of.Color(c[i], c[i+1], c[i+2], c[i+3]));
    return result;
};""".split("\n")
EXTRA_NATIVE = EXTRA_JS = ()
EXTRA_TYPES = ["  addVertex(x: number, y: number, z?: number): this;",
               "  addNormal(x: number, y: number, z?: number): this;",
               "  /** Separate channels are 0–1 floats. */",
               "  addColor(r: number, g: number, b: number, a?: number): this;",
               "  addTexCoord(u: number, v: number): this;",
               "  /** Copy all vertices as x, y, z. Write changes back with setVertexData(). */",
               "  getVertexData(): Float32Array;",
               "  /** Replace all vertices with finite numbers x, y, z. */",
               "  setVertexData(data: Float32Array): this;",
               "  /** x, y, z of all normals. */",
               "  getNormalData(): Float32Array;",
               "  setNormalData(data: Float32Array): this;",
               "  /** r, g, b, a of all colors as 0–1 floats. */",
               "  getColorData(): Float32Array;",
               "  setColorData(data: Float32Array): this;",
               "  /** u, v of all texture coordinates. */",
               "  getTexCoordData(): Float32Array;",
               "  setTexCoordData(data: Float32Array): this;",
               "  getIndexData(): Uint32Array;",
               "  setIndexData(data: Uint32Array): this;"]
# Lets other modules return meshes.
EPILOGUE = ["globalThis._ofMesh_wrap = wrap;"]

# Native result type: TypeScript type, JavaScript wrapper, C++ body.
RESULTS = {
    "ofPrimitiveMode": ("OfPrimitiveMode", None, "return toJS(int({}));"),
    "ofIndexType": ("number", None, "return toJS({});"),
    "glm::vec3": ("OfVec3", "asVec3", "return pointValue({});"),
    "glm::vec2": ("OfVec2", "asVec2", """const auto p = {};
return choc::value::createObject("", "x", p.x, "y", p.y);"""),
    "ofFloatColor": ("OfColor", "asColor", """const auto c = {};
return choc::value::createObject("", "r", channel(c.r), "g", channel(c.g), "b", channel(c.b), "a", channel(c.a));"""),
    "std::vector<glm::vec3>": ("OfVec3[]", "asPoints", """const auto& p = {};
return choc::value::createArray(uint32_t(p.size() * 3), [&](uint32_t i) {{ return double(p[i / 3][i % 3]); }});"""),
    "std::vector<glm::vec2>": ("OfVec2[]", "asTexCoords", """const auto& p = {};
return choc::value::createArray(uint32_t(p.size() * 2), [&](uint32_t i) {{ return double(p[i / 2][i % 2]); }});"""),
    "std::vector<ofFloatColor>": ("OfColor[]", "asColors", """const auto& c = {};
return choc::value::createArray(uint32_t(c.size() * 4), [&](uint32_t i) {{ return channel(c[i / 4][i % 4]); }});"""),
    "std::vector<ofIndexType>": ("number[]", None, """const auto& p = {};
return choc::value::createArray(uint32_t(p.size()), [&](uint32_t i) {{ return double(p[i]); }});"""),
}


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if "*" in f["signature"]:
        return "skip: raw pointer"
    if "ofMeshFace_" in f["signature"]:
        return "skip: native face objects"
    if f["result"].endswith("&") and not f["signature"].endswith("const"):
        return "skip: mutable reference"

    def resolve(t):
        t = t.removeprefix("const ").removesuffix("&").strip().replace("std::size_t", "size_t")
        return re.sub(r"^[VNCT]$|(?<=vector<)[VNCT](?=>)", lambda m: TEMPLATE[m[0]], t)
    f["result"] = resolve(f["result"])
    for p in f["params"]:
        p["type"] = CPP if "ofMesh_" in p["type"] else resolve(p["type"])
    if f["js"] == "constructor" and f["params"]:
        f["params"][1].update(optional=True, default=f"std::vector<{VERTEX}>()")
        return "native constructor with optional vertices"
    if f["name"] == "save":
        # Binary files written by the native function have truncated faces,
        # and load() reads only text.
        f["params"].pop()
        return "native method, text format only"
    if f["name"] == "getFaceNormals":
        f["params"][0]["name"] = "perVertex"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"]
    slot = f"v[{offset}]"
    if base == "ofPrimitiveMode":
        return Argument("OfMeshMode", f"{list(enums[base].values())}.includes(mode({var}))", [f"mode({var})"],
                        f"static_cast<ofPrimitiveMode>(fromJS<int>({slot}))")
    if base == "ofIndexType":
        return Argument("number", f"isIndex({var})", [var], f"toIndex(numVal({slot}, -1))",
                        "size_t", value="toIndex(double({}))")
    if base == "std::vector<ofIndexType>":
        return Argument("readonly number[]", f"list({var}, isIndex)", [var], f"indices({slot})",
                        "std::vector<uint32_t>", value="indices({})")
    if base == "glm::vec2":
        return Argument("{ x: number; y: number }", f"point({var})", [f"{var}.x", f"{var}.y"],
                        f"glm::vec2(fromJS<float>(v[{offset}]), fromJS<float>(v[{offset+1}]))", "Coordinates")
    if base == "std::vector<glm::vec2>":
        return Argument("ReadonlyArray<{ x: number; y: number }>", f"points({var})",
                        [f"{var}.flatMap(p => [p.x, p.y])"], f"texCoords({slot})",
                        "std::vector<Coordinates>", value="copy<glm::vec2>({})")
    if base == "std::vector<glm::vec3>":
        return Argument(f"ReadonlyArray<{objects.POINT}>", f"points({var})", [f"flat({var})"], f"points({slot})",
                        "std::vector<Coordinates>", value="copy<glm::vec3>({})")
    shape = "{ r: number; g: number; b: number; a?: number }"
    if base == "ofFloatColor":
        return Argument(shape, f"color({var})", [f"{var}.{c}" for c in "rgb"] + [f"{var}.a ?? 255"],
                        f"color({', '.join(f'numVal(v[{offset+i}])' for i in range(4))})", "Channels")
    if base == "std::vector<ofFloatColor>":
        return Argument(f"ReadonlyArray<{shape}>", f"list({var}, color)",
                        [f"{var}.flatMap(c => [c.r, c.g, c.b, c.a ?? 255])"], f"colors({slot})",
                        "std::vector<Channels>", value="copy<ofFloatColor>({})")
    if base == "of::filesystem::path":
        return Argument("string", f'typeof {var} === "string"', [var],
                        f"of::filesystem::path(fromJS<std::string>({slot}))")
    return None


def prepare(name):
    """Accept the separate coordinates used by earlier versions of the runtime."""
    if name in ("addVertex", "addNormal"):
        z = "" if name == "addVertex" else " ?? 1"
        return [f"if (a.length === 2 || a.length === 3) a = [{{ x: a[0], y: a[1], z: a[2]{z} }}];"]
    if name == "addTexCoord":
        return ["if (a.length === 2) a = [{ x: a[0], y: a[1] }];"]
    if name == "addColor":
        return ["if (a.length === 3 || a.length === 4) a = [{ r: a[0] * 255, g: a[1] * 255, b: a[2] * 255, a: (a[3] ?? 1) * 255 }];"]
    return []


def check(f, param, var):
    name = param["name"]
    if f["static"] and name in LIMITS:
        low, high = LIMITS[name]
        return f"{var} >= {low} && {var} <= {high}"
    one = re.fullmatch(r"(?:get|set|remove)(Vertex|Normal|Color|TexCoord|Index)", f["name"])
    if one and name in ("i", "index"):
        return f"{var} < this.getNum{PLURALS[one[1]]}()"
    many = re.fullmatch(r"remove(Vertices|Normals|Colors|TexCoords|Indices)", f["name"])
    if many and name == "endIndex":
        return f"a[0] <= {var} && {var} <= this.getNum{many[1]}()"
    if f["name"] in ("setColorForIndices", "getMeshForIndices"):
        if name == "startIndex":
            return f"{var} < this.getNumIndices()"
        if name == "endIndex":
            return f"a[0] <= {var} && {var} <= this.getNumIndices()"
        if name == "endVertIndex":
            return f"a[2] <= {var} && {var} <= this.getNumVertices()"
    return ""


def require(f, param, i):
    """The checks of the methods that JavaScript calls directly."""
    name = param["name"]
    one = re.fullmatch(r"(?:get|set|remove)(Vertex|Normal|Color|TexCoord|Index)", f["name"])
    if one:
        return f"v{i} < o.getNum{PLURALS[one[1]]}()"
    many = re.fullmatch(r"remove(Vertices|Normals|Colors|TexCoords|Indices)", f["name"])
    if many:
        return f"v0 <= v{i} && v{i} <= o.getNum{many[1]}()"
    if f["name"] == "setColorForIndices":
        return f"v{i} < o.getNumIndices()" if name == "startIndex" else f"v0 <= v{i} && v{i} <= o.getNumIndices()"
    raise ValueError(f"No C++ check for {name} of Mesh.{f['js']}")


def before(f):
    name = f["name"]
    if name == "getFaceNormals":
        return ["requireTriangles(o);"]
    if name in ("flatNormals", "smoothNormals"):
        checks = ["checkAttributes(o);"] if name == "smoothNormals" else []
        return ["if (o.getMode() != OF_PRIMITIVE_TRIANGLES || !o.hasVertices()) return {};", "requireTriangles(o);", *checks]
    if name == "mergeDuplicateVertices":
        return ["requireIndices(o);", "checkAttributes(o);"]
    if name == "setColorForIndices":
        return ["checkIndices(o);", "if (o.getNumColors() < o.getNumVertices()) o.getColors().resize(o.getNumVertices());"]
    if name == "getMeshForIndices":
        lines = ["checkIndices(o);", "checkAttributes(o);"]
        if len(f["params"]) == 2:
            lines += ["const auto end = toIndex(numVal(v[2]));",
                      "if (end < o.getNumIndices() && o.getIndex(end) < o.getIndex(toIndex(numVal(v[1]))))",
                      '    throw std::runtime_error("Mesh indices are not in ascending order, pass a vertex range");']
        return lines
    if name == "save":
        return ["checkAttributes(o);", "if (o.hasIndices()) requireTriangles(o);"]
    return []


def replace(f, values):
    if f["name"] == "removeTexCoords":
        # The native function refuses a range that includes the last coordinate.
        return ["auto& t = o.getTexCoords();",
                "t.erase(t.begin() + toIndex(numVal(v[1])), t.begin() + toIndex(numVal(v[2])));", "return {};"]
    return None


def after(f):
    # These native functions leave cached faces stale. Mutable access resets them.
    return ["o.getVertices();"] if f["name"] in ("append", "clearVertices") else []


def expression(f, values):
    types = {"drawVertices": "OF_MESH_POINTS", "drawWireframe": "OF_MESH_WIREFRAME", "drawFaces": "OF_MESH_FILL",
             "draw": values or "OF_MESH_FILL"}
    return f"draw(o, {types[f['name']]})" if f["name"] in types else None


def render(module, model, enums):
    return objects.render(module, model, enums)
