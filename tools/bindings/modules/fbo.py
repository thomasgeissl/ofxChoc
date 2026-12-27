"""Native object adapter for ofFbo."""
from emitters import objects
from model import Argument
from modules import texture

NAME = "Fbo"
CPP = "ofxChocFbos::Fbo"
TS = "OfFbo"
HEADER = "gl/ofFbo.h"
CLASS = "ofFbo"
VERTEX = "glm::vec3"
STORE = "ofxChocFbos::Store"
CLONE = False  # C++ copies share one OpenGL framebuffer.
STORES = (("ofPixels", "pixels"),)
INCLUDES = ("fboStore.h", "pixelAccess.h")
SETTINGS = "OfFboSettings"
MODES = {"NODEFAULTS": 0, "PERSPECTIVE": 1, "MATRIXFLIP": 2}
DEPTHS = texture.DEPTHS.values()
COLORS = texture.INTERNAL
CLEARS = ("clearColorBuffer", "clearDepthBuffer", "clearStencilBuffer", "clearDepthStencilBuffer")

EXTRA_NATIVE = objects.register("_ofFbo_readToPixels", 3, [
    "ofxChocFbos::read(object(store, v[0]), ofxChocPixels::find(pixels, v[1]), fromJS<int>(v[2]));", "return {};"], ("store", "pixels"))

# The order must match ofxChocFbos::settings().
PRELUDE = f"""const oneOf = (...values) => v => values.includes(v);
const count = v => Number.isInteger(v) && v >= 0 && v <= 65536;
const flag = v => typeof v === "boolean";
const colorFormat = oneOf({', '.join(map(str, COLORS))});
const wrapMode = oneOf({', '.join(map(str, texture.WRAPS.values()))});
const filter = oneOf({', '.join(map(str, list(texture.FILTERS.values())[:2]))});
const fields = {{
    width: [0, v => v > 0 && v <= 65536], height: [0, v => v > 0 && v <= 65536], numColorbuffers: [1, count],
    colorFormats: [[], v => Array.isArray(v) && Array.from(v).every(colorFormat)],
    useDepth: [false, flag], useStencil: [false, flag], depthStencilAsTexture: [false, flag],
    textureTarget: [0, oneOf({', '.join(map(str, texture.TARGETS.values()))})], internalformat: [6408, colorFormat],
    depthStencilInternalFormat: [33190, oneOf({', '.join(map(str, DEPTHS))})],
    wrapModeHorizontal: [33071, wrapMode], wrapModeVertical: [33071, wrapMode], minFilter: [9729, filter], maxFilter: [9729, filter],
    numSamples: [0, count]
}};
const isSettings = s => s !== null && typeof s === "object" && s.width > 0 && s.height > 0 &&
    Object.entries(s).every(([k, v]) => Object.hasOwn(fields, k) && (v === undefined || fields[k][1](v)));
const flatten = s => Object.entries(fields).map(([k, [value]]) => s[k] ?? value);
const isIndex = i => Number.isInteger(i) && i >= 0;""".split("\n")

EXTRA_JS = """    static idOf(fbo) { return fbo.#id; }
    readToPixels(pixels = new Pixels(), attachment = 0) {
        if (!(pixels instanceof Pixels) || !isIndex(attachment)) throw new TypeError("Fbo.readToPixels needs of.Pixels and an attachment");
        _ofFbo_readToPixels(this.#id, _ofPixels_id(pixels), attachment);
        return pixels;
    }
    getTexture(attachment = -1) {
        if (attachment !== -1 && !isIndex(attachment)) throw new TypeError("Invalid arguments for Fbo.getTexture");
        return _ofTexture_wrap(_ofxChoc_fbo_getTexture(this.#id, attachment));
    }
    getDepthTexture() { return _ofTexture_wrap(_ofxChoc_fbo_getDepthTexture(this.#id)); }
    drawSubsection(...a) {
        this.getTexture().drawSubsection(...a);
        return this;
    }""".split("\n")
EXTRA_TYPES = ["  draw(position: { x: number; y: number }): this;",
               "  draw(position: { x: number; y: number }, width: number, height: number): this;",
               "  draw(rect: { x: number; y: number; width: number; height: number }): this;",
               "  /** Copy an attachment to the given or new pixels, which are returned. */",
               "  readToPixels(pixels?: OfPixels, attachment?: number): OfPixels;",
               "  /** The texture of an attachment, or the default one. It follows later allocations. */",
               "  getTexture(attachment?: number): OfTexture;",
               "  /** The depth texture. Allocate the FBO with useDepth and depthStencilAsTexture. */",
               "  getDepthTexture(): OfTexture;",
               "  /** Same as getTexture().drawSubsection(). */",
               "  drawSubsection(x: number, y: number, w: number, h: number, sx: number, sy: number, sw?: number, sh?: number): this;",
               "  drawSubsection(x: number, y: number, z: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): this;",
               "  drawSubsection(drawBounds: { x: number; y: number; width: number; height: number }, subsectionBounds: { x: number; y: number; width: number; height: number }): this;"]
EPILOGUE = ["globalThis._ofFbo_id = Fbo.idOf;", "delete Fbo.idOf;",
            f"Object.assign(of, {{ {', '.join(f'FBOMODE_{k}: {v}' for k, v in MODES.items())} }});"]


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or f["js"] == "constructor" and "ofFbo" in sig:
        return "skip: C++ copies share one OpenGL framebuffer"
    if name in ("getTexture", "getDepthTexture", "readToPixels"):
        return "skip: written by hand for of.Texture and of.Pixels"
    if name in ("setUseTexture", "isUsingTexture"):
        return "skip: has no effect"
    if name in ("bind", "unbind"):
        return "skip: use begin(of.FBOMODE_NODEFAULTS)"
    if name in ("flagDirty", "updateTexture"):
        return "skip: getTexture updates multisampled textures"
    if name.startswith("createAndAttach") or name == "attachTexture":
        return "skip: use OfFboSettings"
    if name == "copyTo" or name == "checkStatus" or name.startswith("getId") or name in ("getDepthBuffer", "getStencilBuffer"):
        return "skip: raw OpenGL objects"
    if "ofFboSettings" in sig:
        f["params"][0]["optional"] = False
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == "ofFboSettings":
        return Argument(SETTINGS, f"isSettings({var})", [f"flatten({var})[{i}]" for i in range(15)], f"ofxChocFbos::settings(v, {offset})")
    if base == "std::vector<int>":
        return Argument("readonly number[]", f"Array.isArray({var}) && Array.from({var}).every(isIndex)", [f"Array.from({var})"],
                        f"ofxChocFbos::integers({slot})")
    if base == "ofFboMode":
        return Argument("0 | 1 | 2 | 3", f"[0, 1, 2, 3].includes({var})", [var], f"ofFboMode(fromJS<int>({slot}))")
    if param["name"] == "internalformat":
        return Argument("number", f"colorFormat({var})", [var], f"fromJS<int>({slot})")
    return None


def prepare(name):
    if name == "allocate":
        return ["if (a.length > 1) a = a.map((v, i) => i < 2 && Number.isFinite(v) ? Math.trunc(v) : v);",
                "else if (isSettings(a[0])) a = [{ ...a[0], width: Math.trunc(a[0].width), height: Math.trunc(a[0].height) }];"]
    if name == "draw":
        return ["if (a.length === 1 && rect(a[0])) a = [a[0].x, a[0].y, a[0].width, a[0].height];",
                "else if (point(a[0])) a = [a[0].x, a[0].y, ...a.slice(1)];"]
    return []


def check(f, param, var):
    if f["name"] == "allocate" and param["name"] in ("width", "height"):
        return f"{var} > 0"
    if param["name"] in ("numSamples", "defaultTexture", "i", "buffer_idx") and param["type"] != "const std::vector<int> &":
        return f"isIndex({var})"
    return ""


def before(f):
    if f["name"] == "draw":
        return ["if (!o.isAllocated()) return {};", "ofxChocFbos::requireTexture(o);"]
    if "Anchor" in f["name"]:
        return ["ofxChocFbos::requireTexture(o);"]
    return []


def after(f):
    return []


def replace(f, values):
    name = f["name"]
    if name == "allocate":
        settings = values if "ofFboSettings" in f["signature"] else f"ofxChocFbos::settings({values})"
        return [f"ofxChocFbos::allocate(store, o, {settings});", "return {};"]
    if name == "clear":
        return ["ofxChocFbos::clear(store, o);", "return {};"]
    if name == "begin":
        return [f"store.begin(o, {values or 'OF_FBOMODE_PERSPECTIVE | OF_FBOMODE_MATRIXFLIP'});", "return {};"]
    if name == "end":
        return ["store.end(o);", "return {};"]
    if name in CLEARS:
        return [f"ofxChocFbos::clearBuffer(o, [&] {{ o.{name}({values}); }});", "return {};"]
    if name.startswith("setActiveDrawBuffer"):
        ids = f"{{ {values} }}" if name.endswith("Buffer") else values
        return [f"const auto ids = ofxChocFbos::buffers(o, {ids});", "ofxChocFbos::bound(o, [&] { o.setActiveDrawBuffers(ids); });", "return {};"]
    if name == "activateAllDrawBuffers":
        return ["ofxChocFbos::bound(o, [&] { o.activateAllDrawBuffers(); });", "return {};"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
