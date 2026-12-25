"""Native object adapter for ofVideoPlayer."""
from emitters import objects
from model import Argument
from modules.pixels import FORMATS

NAME = "VideoPlayer"
CPP = "ofxChocVideo::Player"
TS = "OfVideoPlayer"
HEADER = "video/ofVideoPlayer.h"
CLASS = "ofVideoPlayer"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies share one player.
STORES = (("ofPixels", "pixels"),)
INCLUDES = ("videoAccess.h", "pixelAccess.h")
LOOPS = {"NONE": 1, "PALINDROME": 2, "NORMAL": 3}

RESULTS = {
    "const ofPixels &": ("OfPixels", "_ofPixels_wrap", "return ofxChocPixels::share(pixels, {});"),
    "ofPixelFormat": ("OfPixelFormat | null", "asFormat", "return toJS(int({}));"),
    "ofLoopType": ("1 | 2 | 3", None, "return toJS(int({}));"),
    "of::filesystem::path": ("string", None, "return toJS(ofPathToString({}));"),
}


def pixel_color(name):
    return objects.register(f"_of{name}_getPixelColor", 3, [
        "const auto c = object(store, v[0]).pixelColor(numVal(v[1]), numVal(v[2]));",
        'return choc::value::createObject("", "r", int(c.r), "g", int(c.g), "b", int(c.b));'])


# Shared with of.VideoGrabber.
COMMON_PRELUDE = [f"const formats = [{', '.join(f'{chr(34)}{f}{chr(34)}' for f in FORMATS)}];",
                  "const asFormat = i => formats[i] ?? null;",
                  "const isInt = v => Number.isInteger(v) && v >= 0 && v <= 2147483647;"]
COMMON_TYPES = ["  draw(position: { x: number; y: number }): this;",
                "  draw(position: { x: number; y: number }, width: number, height: number): this;",
                "  draw(rect: { x: number; y: number; width: number; height: number }): this;",
                "  /** The texture of the current frame. It follows later frames. */",
                "  getTexture(): OfTexture;",
                "  /** Read one pixel of the current frame without copying it. Black outside. */",
                "  getPixelColor(x: number, y: number): OfPixelColor;"]


def common_js(name):
    return f"""    static idOf(video) {{ return video.#id; }}
    getPixelColor(x, y) {{
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError("Invalid arguments for {name}.getPixelColor");
        return _of{name}_getPixelColor(this.#id, x, y);
    }}""".split("\n")


def common_epilogue(name):
    return [f"globalThis._of{name}_id = {name}.idOf;", f"delete {name}.idOf;"]


EXTRA_NATIVE = pixel_color(NAME)
PRELUDE = COMMON_PRELUDE
EXTRA_JS = [*common_js(NAME),
            "    pause(paused = true) { return this.setPaused(paused); }",
            "    setLoop(loop = true) {",
            '        if (typeof loop !== "boolean") throw new TypeError("Invalid arguments for VideoPlayer.setLoop");',
            f"        return this.setLoopState(loop ? {LOOPS['NORMAL']} : {LOOPS['NONE']});", "    }"]
EXTRA_TYPES = [*COMMON_TYPES, "  /** Same as setPaused(). */", "  pause(paused?: boolean): this;",
               "  /** Same as setLoopState() with of.LOOP_NORMAL or of.LOOP_NONE. */", "  setLoop(loop?: boolean): this;"]
EPILOGUE = [*common_epilogue(NAME), f"Object.assign(of, {{ {', '.join(f'LOOP_{k}: {v}' for k, v in LOOPS.items())} }});"]


def common_policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name in ("bind", "unbind"):
        return "skip: use getTexture().bind()"
    if "ofTexture" in sig:
        return "skip: written by hand in textureAccess.h"
    if name == "getPixels" and not sig.endswith("const"):
        return "skip: mutable reference"
    return "native method"


def policy(f):
    if f["name"] in ("getPlayer", "setPlayer"):
        return "skip: native players are not exposed"
    if f["name"] == "closeMovie":
        return "skip: same as close()"
    return common_policy(f)


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == "of::filesystem::path":
        return Argument("string", f'typeof {var} === "string"', [var], f"of::filesystem::path(fromJS<std::string>({slot}))")
    if base == "ofPixelFormat":
        return Argument("OfPixelFormat", f"formats.includes({var})", [f"formats.indexOf({var})"], f"ofPixelFormat(fromJS<int>({slot}))")
    if base == "ofLoopType":
        return Argument("1 | 2 | 3", f"[1, 2, 3].includes({var})", [var], f"ofLoopType(fromJS<int>({slot}))")
    if base == "int":
        return Argument("number", f"isInt({var})", [var], f"fromJS<int>({slot})")
    return None


def prepare(name):
    if name == "draw":
        return ["if (a.length === 1 && rect(a[0])) a = [a[0].x, a[0].y, a[0].width, a[0].height];",
                "else if (point(a[0])) a = [a[0].x, a[0].y, ...a.slice(1)];"]
    if name == "setFrame":
        return ["a = a.map(v => Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : v);"]
    return []


def check(f, param, var):
    return ""


def before(f):
    return ["if (!o.isDrawable()) return {};"] if f["name"] == "draw" else []


def after(f):
    return []


def expression(f, values):
    return "o.frame()" if f["name"] == "getPixels" else None


def render(module, model, enums):
    return objects.render(module, model, enums)
