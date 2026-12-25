"""Native object adapter for ofShader."""
import re

from emitters import objects
from model import Argument

NAME = "Shader"
CPP = "ofxChocShaders::Shader"
TS = "OfShader"
HEADER = "gl/ofShader.h"
CLASS = "ofShader"
VERTEX = "glm::vec3"
STORE = "ofxChocShaders::Store"
CLONE = False  # C++ copies share one OpenGL program.
INCLUDES = ("shaderStore.h",)
TYPES = {"VERTEX_SHADER": 0x8B31, "FRAGMENT_SHADER": 0x8B30, "GEOMETRY_SHADER": 0x8DD9}
VALUES = "values"  # stands for pointers and matrices, which take arrays of any count

EXTRA_NATIVE = []
PRELUDE = f"""const types = [{', '.join(map(str, TYPES.values()))}];
const isText = v => typeof v === "string";
const isMap = (map, key, value) => map !== null && typeof map === "object" && Object.entries(map).every(([k, v]) => key(k) && value(v));
const isType = k => types.map(String).includes(k);
const isName = k => /^[A-Za-z_]\\w*$/.test(k);
const isInt = v => Number.isInteger(v) && Math.abs(v) <= 2147483647;
const fields = {{
    shaderFiles: v => isMap(v, isType, v => isText(v) && v !== ""), shaderSources: v => isMap(v, isType, isText),
    intDefines: v => isMap(v, isName, isInt), floatDefines: v => isMap(v, isName, Number.isFinite),
    sourceDirectoryPath: isText, bindDefaults: v => typeof v === "boolean"
}};
const isSettings = s => isMap(s, () => true, () => true) && Object.entries(s).every(([k, v]) => Object.hasOwn(fields, k) && (v === undefined || fields[k](v))) &&
    types.some(t => s.shaderFiles?.[t] !== undefined || s.shaderSources?.[t] !== undefined) &&
    !types.some(t => s.shaderFiles?.[t] !== undefined && s.shaderSources?.[t] !== undefined);
const isValues = (v, size, value) => (Array.isArray(v) || v instanceof Float32Array || v instanceof Int32Array) &&
    v.length > 0 && v.length % size === 0 && Array.from(v).every(value);""".split("\n")

EXTRA_JS = """    static idOf(shader) { return shader.#id; }""".split("\n")
EXTRA_TYPES = ["  /** Pass a texture, or an object that has one, to a sampler. Location 0 is the texture being drawn. */",
               "  setUniformTexture(name: string, source: OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber, location: number): this;"]
EPILOGUE = ["globalThis._ofShader_id = Shader.idOf;", "delete Shader.idOf;",
            f"Object.assign(of, {{ {', '.join(f'GL_{k}: {v}' for k, v in TYPES.items())} }});"]


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or f["js"] == "constructor" and "ofShader" in sig:
        return "skip: C++ copies share one OpenGL program"
    if name == "setUniformTexture":
        return "skip: written by hand for of.Texture and the classes that contain one"
    if "TransformFeedback" in name + sig or "UniformBlock" in name:
        return "skip: buffer objects are not exposed"
    if "Compute" in name:
        return "skip: compute shaders need buffer objects or image units"
    if name == "setUniforms":
        return "skip: parameter groups are not exposed"
    if name.startswith("setAttribute") and name.endswith("v"):
        return "skip: raw pointers"
    if re.fullmatch(r"setAttribute\d[sd]", name):
        return "skip: use the float version"
    if name in ("setShadowUniforms", "setPbrEnvironmentMapUniforms"):
        return "skip: lights and materials are not exposed"
    if "Geometry" in name:
        return "skip: use layout qualifiers in the geometry shader"
    if name in ("setupShaderFromSource", "setupShaderFromFile", "linkProgram", "bindDefaults", "bindAttribute"):
        return "skip: use OfShaderSettings"
    if name in ("getProgram", "getShader"):
        return "skip: raw OpenGL objects"
    if re.fullmatch(r"setUniform(\d[fi]v|Matrix\df)", name):
        # The count follows from the number of values.
        f["params"] = [f["params"][0], {**f["params"][1], "name": VALUES, "type": VALUES}]
    f["result"] = f["result"].replace("GLint", "int")
    return "native method"


def shape(name):
    """Numbers per item, C++ element type."""
    size = int(re.search(r"\d", name)[0])
    return (size * size, "float") if "Matrix" in name else (size, "int" if "i" in name[-2:] else "float")


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if param["name"] == "type":
        return Argument(" | ".join(map(str, TYPES.values())), f"types.includes({var})", [var], f"GLenum(fromJS<int>({slot}))")
    if base == "ofShaderSettings":
        return Argument("OfShaderSettings", f"isSettings({var})", [f"JSON.stringify({var})"], f"ofxChocShaders::settings(fromJS<std::string>({slot}))")
    if base.endswith("path") or base in ("std::string", "string"):
        return Argument("string", f"isText({var})", [var], f"fromJS<std::string>({slot})")
    if base == VALUES:
        return Argument("readonly number[] | Float32Array | Int32Array", "true", [f"Array.from({var})"], slot)
    if base == "GLint":
        return Argument("number", f"isInt({var}) && {var} >= 0", [var], f"fromJS<int>({slot})")
    if base in ("glm::vec2", "glm::vec4"):
        keys = "xyzw"[:int(base[-1])]
        return Argument("{ " + "; ".join(f"{k}: number" for k in keys) + " }",
                        f"{var} && [{', '.join(f'{var}.{k}' for k in keys)}].every(Number.isFinite)", [f"{var}.{k}" for k in keys],
                        f"{base}({', '.join(f'fromJS<float>(v[{offset + i}])' for i in range(len(keys)))})")
    return None


def prepare(name):
    if re.fullmatch(r"setUniform\di", name):
        return ["a = a.map(v => typeof v === \"number\" ? Math.trunc(v) : v);"]
    return []


def check(f, param, var):
    if param["type"] == VALUES:
        size, element = shape(f["name"])
        return f"isValues({var}, {size}, {'isInt' if element == 'int' else 'Number.isFinite'})"
    return ""


def before(f):
    if f["name"] in ("getAttributeLocation", "getShaderSource") or f["name"].startswith(("print", "setAttribute")):
        return ["ofxChocShaders::requireLoaded(o);"]
    return []


def after(f):
    return []


def replace(f, values):
    name = f["name"]
    if name == "load":
        if len(f["params"]) == 1:
            return [f"const auto path = {values};", 'return toJS(ofxChocShaders::load(store, o, path + ".vert", path + ".frag"));']
        return [f"return toJS(ofxChocShaders::load(store, o, {values}));"]
    if name == "setup":
        return [f"return toJS(ofxChocShaders::load(store, o, {values}));"]
    if name == "unload":
        return ["ofxChocShaders::unload(store, o);", "return {};"]
    if name in ("begin", "end"):
        return [f"store.{name}(o);", "return {};"]
    if name.startswith("setUniform"):
        lines = []
        if f["params"][-1]["type"] == VALUES:
            size, element = shape(name)
            label, slot = values.split(", ")
            if "Matrix" in name:
                lines = [f"const auto m = ofxChocShaders::matrices<glm::mat{name[-2]}>({slot});"]
                values = f"{label}, m[0], int(m.size())"
            else:
                lines = [f"const auto n = ofxChocShaders::numbers<{element}>({slot});"]
                values = f"{label}, n.data(), int(n.size() / {size})"
        return [*lines, f"ofxChocShaders::bound(o, [&] {{ o.{name}({values}); }});", "return {};"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
