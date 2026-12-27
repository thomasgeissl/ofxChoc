"""Native object adapter for ofSoundPlayer."""
from emitters import objects
from model import Argument

NAME = "SoundPlayer"
CPP = "ofxChocSound::Player"
TS = "OfSoundPlayer"
HEADER = "sound/ofSoundPlayer.h"
CLASS = "ofSoundPlayer"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies share one player.
INCLUDES = ("soundAccess.h",)
RESULTS = {"unsigned int": ("number", None, "return toJS({});")}
EXTRA_NATIVE = []
EXTRA_JS = []
EXTRA_TYPES = ["  setLoop(): this;", "  setMultiPlay(): this;"]


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if f["name"] in ("getPlayer", "setPlayer"):
        return "skip: native players are not exposed"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base == "of::filesystem::path":
        return Argument("string", f'typeof {var} === "string"', [var], f"of::filesystem::path(fromJS<std::string>(v[{offset}]))")
    return None


def prepare(name):
    if name in ("setLoop", "setMultiPlay"):
        return ["if (!a.length) a = [true];"]
    if name == "setPositionMS":
        return ["a = a.map(v => Number.isFinite(v) ? Math.trunc(v) : v);"]
    return []


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    return objects.render(module, model, enums)
