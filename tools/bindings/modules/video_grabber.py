"""Native object adapter for ofVideoGrabber."""
from emitters import objects
from modules import video_player as video

NAME = "VideoGrabber"
CPP = "ofxChocVideo::Grabber"
TS = "OfVideoGrabber"
HEADER = "video/ofVideoGrabber.h"
CLASS = "ofVideoGrabber"
VERTEX = video.VERTEX
CLONE = False  # C++ copies share one grabber.
STORES = video.STORES
INCLUDES = video.INCLUDES
RESULTS = {**video.RESULTS,
           "std::vector<ofVideoDevice>": ("OfVideoDevice[]", None, "return ofxChocVideo::devices({});")}

EXTRA_NATIVE = video.pixel_color(NAME)
PRELUDE = video.COMMON_PRELUDE
EXTRA_JS = video.common_js(NAME)
EXTRA_TYPES = [*video.COMMON_TYPES, "  /** The default size is 640 x 480. */", "  setup(w?: number): boolean;", "  setVerbose(): this;"]
EPILOGUE = video.common_epilogue(NAME)

argument = video.argument
before = video.before
after = video.after
expression = video.expression


def policy(f):
    if f["name"] in ("getGrabber", "setGrabber"):
        return "skip: native grabbers are not exposed"
    return video.common_policy(f)


def prepare(name):
    if name == "setup":
        return ["a = [a[0] ?? 640, a[1] ?? 480, ...a.slice(2)].map(v => Number.isFinite(v) ? Math.trunc(v) : v);"]
    if name == "setVerbose":
        return ["if (!a.length) a = [true];"]
    if name in ("setDeviceID", "setDesiredFrameRate"):
        return ["a = a.map(v => Number.isFinite(v) ? Math.trunc(v) : v);"]
    return video.prepare(name)


def check(f, param, var):
    if f["name"] == "setup" and param["type"] == "int" or f["name"] == "setDesiredFrameRate":
        return f"{var} > 0 && {var} <= 65536"
    return ""


def render(module, model, enums):
    return objects.render(module, model, enums)
