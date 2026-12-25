"""Native object adapter for ofShadow, which is a part of ofLight."""
from emitters import objects
from model import Argument
from modules import light

NAME = "Shadow"
CPP = light.CPP
STATIC = "ofShadow"
TS = "OfShadow"
HEADER = "gl/ofShadow.h"
CLASS = "ofShadow"
PART_OF = "Light"
VERTEX = light.VERTEX
STORE = light.STORE
CLONE = False
INCLUDES = light.INCLUDES
RESULTS = {"const float &": ("number", None, "return toJS({});"), "GLenum": ("number", None, "return toJS(int({}));")}
TYPES = {"SHADOW_TYPE_HARD": 0, "SHADOW_TYPE_PCF_LOW": 1, "SHADOW_TYPE_PCF_MED": 2, "SHADOW_TYPE_PCF_HIGH": 3}
LIGHTS = {"LIGHT_POINT": 0, "LIGHT_DIRECTIONAL": 1, "LIGHT_SPOT": 2, "LIGHT_AREA": 3}
WINDING = {"GL_CW": 0x0900, "GL_CCW": 0x0901}
PRELUDE = []
EXTRA_NATIVE = []
EXTRA_JS = []
EXTRA_TYPES = []


def policy(f):
    name = f["name"]
    if f["js"] == "constructor":
        return "skip: use light.getShadow()"
    if name.endswith(("TexId", "FboId")) or name == "getTextureTarget":
        return "skip: raw OpenGL names"
    if name == "clear":
        return "skip: internal"
    if name == "setupShadowDepthShader":
        return "skip: use Material.setDepthShaderMain()"
    if f["static"] and name in ("getDepthMapWidth", "getDepthMapHeight", "getShadowTypeAsString"):
        return "skip: use the method without arguments"
    return "native method"


def argument(param, var, offset, enums):
    slot = f"fromJS<int>(v[{offset}])"
    if param["type"] == "ofShadowType":
        return choice(TYPES, var, f"ofShadowType({slot})")
    if param["name"] == "aLightType":
        return choice(LIGHTS, var, slot)
    if param["type"] == "GLenum":
        return choice(WINDING, var, f"GLenum({slot})")
    return None


def choice(names, var, cpp):
    values = list(names.values())
    return Argument(" | ".join(map(str, values)), f"{values}.includes({var})", [var], cpp)


def prepare(name):
    return []


def check(f, param, var):
    if param["type"] == "int" and param["name"] != "aLightType":
        return f"{var} >= 1 && {var} <= 16384"
    if f["name"] in ("setNearClip", "setFarClip", "setDirectionalBounds"):
        return f"{var} > 0"
    if "SampleRadius" in f["name"] or f["name"] == "setStrength":
        return f"{var} >= 0"
    return ""


def before(f):
    # Allocating the depth map binds the framebuffer of the window.
    return ["const ofxChocGLStateScope state;"] if f["name"] == "setEnabled" else []


def after(f):
    return []


def expression(f, values):
    if f["name"] == "setDirectionalBounds":
        return f"o.setShadowBounds({values})"
    return f"o.getShadow().{f['name']}({values})"


def render(module, model, enums):
    names = {**TYPES, **WINDING}
    module.EPILOGUE = [f"Object.assign(of, {{ {', '.join(f'{k}: {v}' for k, v in names.items())} }});",
                       "globalThis._ofShadow_of = light => new Shadow(key, light);"]
    cpp, types = objects.render(module, model, enums)
    return cpp, [*types, "interface OfShadowConstants {", *(f"  readonly {k}: {v};" for k, v in names.items()), "}"]
