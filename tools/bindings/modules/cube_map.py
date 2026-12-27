"""Native object adapter for ofCubeMap."""
from emitters import objects
from model import Argument

NAME = "CubeMap"
CPP = "ofxChocCubeMaps::CubeMap"
TS = "OfCubeMap"
HEADER = "gl/ofCubeMap.h"
CLASS = "ofCubeMap"
VERTEX = "glm::vec3"
STORE = "ofxChocCubeMaps::Store"
CLONE = False
INCLUDES = ("cubeMapStore.h",)
SIZES = ("resolution", "irradianceRes", "preFilterRes")
FLAGS = ("overwriteCache", "useCache", "flipVertically", "useMaximumPrecision")
PRELUDE = f"""const isText = v => typeof v === "string";
const isFlag = v => typeof v === "boolean";
const isSize = v => Number.isInteger(v) && v >= 1 && v <= 8192;
const fields = {{
    filePath: isText, cacheDirectory: isText,
    {', '.join(f'{k}: isFlag' for k in FLAGS)},
    {', '.join(f'{k}: isSize' for k in SIZES)}
}};
const isSettings = s => s !== null && typeof s === "object" && isText(s.filePath) && Object.entries(s).every(([k, v]) => Object.hasOwn(fields, k) && (v === undefined || fields[k](v)));""".split("\n")
EXTRA_NATIVE = []
EXTRA_JS = []
EXTRA_TYPES = []


def policy(f):
    name = f["name"]
    if name in ("getTextureTarget", "getTextureId", "getIrradianceMapId", "getPrefilterMapId"):
        return "skip: raw OpenGL names"
    if name in ("setUseBrdfLutTexture", "isUsingLutBrdfTexture"):
        return "skip: the native PBR shader does not compile with it"
    if name == "operator=" or f["js"] == "constructor" and f["params"]:
        return "skip: copies cannot load, load the file again"
    if name == "isEnabled" and not f["signature"].endswith("const"):
        return "skip: same as the const overload"
    return "native method"


def argument(param, var, offset, enums):
    if "path" in param["type"]:
        return Argument("string", f"isText({var})", [var], f"fromJS<std::string>(v[{offset}])")
    if "ofCubeMapSettings" in param["type"]:
        return Argument("OfCubeMapSettings", f"isSettings({var})", [f"JSON.stringify({var})"],
                        f"ofxChocCubeMaps::settings(fromJS<std::string>(v[{offset}]))")
    return None


def prepare(name):
    return []


def check(f, param, var):
    if param["type"] == "int":
        return f"isSize({var})"
    if f["name"] in ("drawPrefilteredCube", "setExposure"):
        return f"{var} >= 0 && {var} <= 1"
    return ""


def before(f):
    return []


def after(f):
    return []


def replace(f, values):
    name = "drawCubeMap" if f["name"] == "draw" else f["name"]
    if name == "load":
        return ["bool result = false;", f"store.create([&] {{ result = o.load({values}); }});", "return toJS(result);"]
    if name.startswith("draw"):
        return [f"store.draw([&] {{ o.{name}({values}); }});", "return {};"]
    return None


def render(module, model, enums):
    cpp, types = objects.render(module, model, enums)
    return cpp, ["interface OfCubeMapSettings {", "  /** A panorama with a ratio of 2:1. Only .hdr and .exr files light materials. */",
                 "  filePath: string;", "  cacheDirectory?: string;", *(f"  {k}?: boolean;" for k in FLAGS),
                 *(f"  {k}?: number;" for k in SIZES), "}", *types]
