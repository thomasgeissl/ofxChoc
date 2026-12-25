"""Native object adapter for ofMaterial."""
import re

from emitters import objects
from model import Argument
from modules import light

NAME = "Material"
CPP = "ofxChocMaterials::Material"
TS = "OfMaterial"
HEADER = "gl/ofMaterial.h"
CLASS = "ofMaterial"
VERTEX = "glm::vec3"
STORE = "ofxChocMaterials::Store"
INCLUDES = ("materialStore.h",)
SOURCE = "OfTexture | OfImage | OfFbo | OfVideoPlayer | OfVideoGrabber"
SHADERS = {"VERTEX_SHADER": 0x8B31, "FRAGMENT_SHADER": 0x8B30}
RESULTS = {**light.RESULTS, "const std::string": ("string", None, "return toJS({});"),
           "std::shared_ptr<ofTexture>": ("OfTexture | null", "asTexture", "return toJS({});")}
COLORS = ("diffuse", "ambient", "specular", "emissive")
NUMBERS = ("shininess", "metallic", "roughness", "reflectance", "clearCoatStrength", "clearCoatRoughness",
           "displacementStrength", "displacementNormalsStrength", "normalGeomToNormalMapMix")

EXTRA_NATIVE = objects.register("_ofMaterial_getSettings", 1, ["return ofxChocMaterials::settings(object(store, v[0]));"])
PRELUDE = f"""const isText = v => typeof v === "string";
const isName = v => isText(v) && /^[A-Za-z_]\\w*$/.test(v);
const isInt = v => Number.isInteger(v) && Math.abs(v) <= 2147483647;
const isBool = v => typeof v === "boolean";
const fields = {{
    {', '.join(f'{k}: color' for k in COLORS)},
    {', '.join(f'{k}: Number.isFinite' for k in NUMBERS)},
    isPbr: isBool, clearCoatEnabled: isBool, texCoordScale: point, postFragment: isText
}};
const isSettings = s => s !== null && typeof s === "object" && Object.entries(s).every(([k, v]) => Object.hasOwn(fields, k) && (v === undefined || fields[k](v)));
const isMatrix = (v, size) => (Array.isArray(v) || v instanceof Float32Array) && v.length === size && Array.from(v).every(Number.isFinite);
const textureOf = v => v instanceof Texture ? v : typeof v?.getTexture === "function" ? v.getTexture() : null;
const asTexture = id => id === undefined || id === null ? null : _ofTexture_wrap(id);""".split("\n")
# The settings use functions that the emitter defines after the prelude, so they are looked up later.
PRELUDE = [line.replace(": color", ": v => color(v)").replace("texCoordScale: point", "texCoordScale: v => point(v)") for line in PRELUDE]

EXTRA_JS = f"""    getSettings() {{
        const s = _ofMaterial_getSettings(this.#id);
        for (const k of {list(COLORS)}) s[k] = asColor(s[k]);
        s.texCoordScale = new of.Vec2(s.texCoordScale.x, s.texCoordScale.y);
        return s;
    }}""".split("\n")
EXTRA_TYPES = ["  /** The current settings, which setup() accepts. */", "  getSettings(): Required<OfMaterialSettings>;"]


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name == "getSettings":
        return "skip: written by hand"
    if "epthShader" in name:
        return "skip: shadows are not exposed"
    if name == "uploadMatrices":
        return "skip: called by the renderer"
    if name == "setCustomUniformTexture" and "int" in sig:
        return "skip: raw OpenGL names and image units"
    if name == "getHighestUniformTextureLocation":
        return "skip: raw image units"
    if name == "removeCustomUniformTexture" and "TextureType" in sig:
        return "skip: use removeTexture()"
    if name == "loadTexture" and len(f["params"]) == 4:
        # Materials support only GL_TEXTURE_2D.
        f["params"] = [p for p in f["params"] if p["name"] != "bTex2d"]
    return "native method"


def vector(size, element, var, offset):
    keys = "xyzw"[:size]
    test = "isInt" if element == "int" else "Number.isFinite"
    values = ", ".join(f"fromJS<{element}>(v[{offset + i}])" for i in range(size))
    kind = f"glm::vec<{size}, int>" if element == "int" else f"glm::vec{size}"
    return Argument("{ " + "; ".join(f"{k}: number" for k in keys) + " }",
                    f"{var} && [{', '.join(f'{var}.{k}' for k in keys)}].every({test})",
                    [f"{var}.{k}" for k in keys], f"{kind}({values})")


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == "ofFloatColor":
        return light.color(var, offset)
    if base == "ofMaterialSettings":
        return Argument("OfMaterialSettings", f"isSettings({var})", [f"JSON.stringify({var})"],
                        f"ofxChocMaterials::settings(fromJS<std::string>({slot}))")
    if base == "ofMaterialTextureType":
        return Argument("number", f"Number.isInteger({var}) && {var} >= 1 && {var} <= 15", [var], f"ofMaterialTextureType(fromJS<int>({slot}))")
    if base == "ofTexture":
        return Argument(SOURCE, f"{var} instanceof Texture", [f"_ofTexture_id({var})"], f"store.source({slot})")
    if base == "std::shared_ptr<ofShader>":
        return Argument("OfShader | null", f"({var} === null || {var} instanceof Shader)", [f"{var} === null ? -1 : _ofShader_id({var})"],
                        f"numVal({slot}) < 0 ? nullptr : store.shader({slot})")
    if base == "GLenum":
        return Argument(" | ".join(map(str, SHADERS.values())), f"{list(SHADERS.values())}.includes({var})", [var], f"GLenum(fromJS<int>({slot}))")
    if base == "std::string":
        test = "isName" if param["name"] in ("name", "aDefineName") else "isText"
        return Argument("string", f"{test}({var})", [var], f"fromJS<std::string>({slot})")
    if match := re.fullmatch(r"glm::vec(\d)", base):
        return vector(int(match[1]), "float", var, offset)
    if match := re.fullmatch(r"glm::vec<(\d), int.*>", base):
        return vector(int(match[1]), "int", var, offset)
    if match := re.fullmatch(r"glm::mat(\d)", base):
        size = int(match[1]) ** 2
        return Argument("readonly number[] | Float32Array", f"isMatrix({var}, {size})", [f"Array.from({var})"],
                        f"ofxChocShaders::matrices<{base}>({slot})[0]")
    return None


def prepare(name):
    if re.fullmatch(r"set\w*Texture", name):
        # The array keeps the views of other objects alive during the call.
        return ["a = a.map(v => textureOf(v) ?? v);"]
    return []


def check(f, param, var):
    if f["name"] == "setShininess":
        return f"{var} >= 0"
    return ""


def before(f):
    return []


def after(f):
    return []


def replace(f, values):
    name = f["name"]
    if name == "begin":
        return ["(void)o;", "store.begin(int(numVal(v[0])));", "return {};"]
    if name == "end":
        return ["store.end(o);", "return {};"]
    if name == "getLoadedTexture":
        return [f"const auto type = {values};", "if (!o.hasLoadedTexture(type)) return {};",
                "return toJS(store.textures->addView(o.getLoadedTexture(type)));"]
    if re.fullmatch(r"set\w+Texture", name) and name != "setCustomUniformTexture":
        kind = re.sub(r"(?<=[a-z])(?=[A-Z])", "_", name[3:-7]).upper().replace("CLEAR_COAT", "CLEARCOAT")
        name, values = "setTexture", f"OF_MATERIAL_TEXTURE_{kind}, {values}"
    if name.startswith("setCustomUniform") and not name.endswith("Texture"):
        return [f"store.change(o, [&] {{ o.declare(\"{name[16:]}\", fromJS<std::string>(v[1])); o.{name}({values}); }});", "return {};"]
    if f["result"] == "void":
        return [f"store.change(o, [&] {{ o.{name}({values}); }});", "return {};"]
    if name in ("loadTexture", "removeShaderDefine", "removeCustomUniformTexture"):
        return ["bool result = false;", f"store.change(o, [&] {{ result = o.{name}({values}); }});", "return toJS(result);"]
    return None


def render(module, model, enums):
    names = {k.removeprefix("OF_"): v for k, v in enums["ofMaterialTextureType"].items() if 1 <= v <= 15}
    module.EPILOGUE = [f"Object.assign(of, {{ {', '.join(f'{k}: {v}' for k, v in names.items())} }});"]
    cpp, types = objects.render(module, model, enums)
    return cpp, [*types, "interface OfMaterialConstants {", *(f"  readonly {k}: {v};" for k, v in names.items()), "}"]
