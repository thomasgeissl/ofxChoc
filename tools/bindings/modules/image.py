"""Native object adapter for ofImage."""
from emitters import objects
from model import Argument

NAME = "Image"
CPP = "ofImage"
TS = "OfImage"
HEADER = "graphics/ofImage.h"
CLASS = "ofImage_"
VERTEX = "glm::vec3"
STORES = (("ofPixels", "pixels"), ("ofBuffer", "buffers"))
INCLUDES = ("pixelAccess.h", "../../libs/choc/memory/choc_Base64.h")
SETTINGS = "OfImageLoadSettings"
MAX_PIXELS = 268435456

HELPERS = """// Images support only gray, RGB and RGBA.
inline ofPixels imagePixels(ofPixels result) {
    if (!result.isAllocated()) throw std::runtime_error("Pixels are not allocated");
    if (result.getPixelFormat() == OF_PIXELS_BGR || result.getPixelFormat() == OF_PIXELS_BGRA) result.swapRgb();
    if (result.getPixelFormat() == OF_PIXELS_GRAY_ALPHA) pixels::setNumChannels(result, 4);
    return result;
}
inline ofImageLoadSettings settings(const choc::value::Value* accurate, const choc::value::Value* exifRotate,
                                    const choc::value::Value* grayscale) {
    ofImageLoadSettings result;
    result.accurate = fromJS<bool>(accurate);
    result.exifRotate = fromJS<bool>(exifRotate);
    result.grayscale = fromJS<bool>(grayscale);
    return result;
}
// The native function reads and writes channels without checking bounds.
inline int channelIndex(const ofImage& o, double index) {
    const auto& p = o.getPixels();
    if (!p.isAllocated() || !(index >= 0 && index + p.getNumChannels() <= p.size()))
        throw std::out_of_range("Color index is outside the image");
    return int(index);
}
// The native function leaves new memory uninitialized.
inline void allocate(ofImage& o, int w, int h, ofImageType type) {
    if (o.isAllocated() && o.getWidth() == w && o.getHeight() == h && o.getImageType() == type) return;
    o.allocate(w, h, type);
    o.getPixels().set(0);
    o.update();
}
// The native function weights red as blue when it converts RGB to gray.
inline void setImageType(ofImage& o, ofImageType type) {
    if (!o.isAllocated() || o.getImageType() == type) return;
    if (type == OF_IMAGE_GRAYSCALE) {
        const auto format = o.getPixels().getPixelFormat();
        if (format == OF_PIXELS_RGB || format == OF_PIXELS_RGBA) o.getPixels().swapRgb();
        o.setImageType(type);
        return;
    }
    pixels::setNumChannels(o.getPixels(), type == OF_IMAGE_COLOR ? 3 : 4);
    o.update();
}""".split("\n")

PRELUDE = f"""const bytes = d => d instanceof ArrayBuffer ? new Uint8Array(d) :
    ArrayBuffer.isView(d) && d.BYTES_PER_ELEMENT === 1 ? d : null;
const integers = a => a.map(v => typeof v === "number" ? Math.trunc(v) : v);
const isSettings = s => s !== null && typeof s === "object" && !bytes(s) &&
    [s.accurate, s.exifRotate, s.grayscale].every(v => v === undefined || typeof v === "boolean");
const flags = (s = {{}}) => [s.accurate ?? false, s.exifRotate ?? false, s.grayscale ?? false];
const isPixels = p => p instanceof Pixels;
const area = (w, h) => w > 0 && h > 0 && w * h <= {MAX_PIXELS};
const loadBytes = (id, data, settings = {{}}) => {{
    if (!isSettings(settings)) throw new TypeError("Invalid arguments for Image.load");
    if (!data.length) return false;
    const buffer = _ofImage_newBuffer(data.length);
    try {{
        _ofxChoc_write("buffer", buffer, data.buffer, data.byteOffset, data.length);
        return _ofImage_loadBuffer(id, buffer, ...flags(settings));
    }} finally {{ _ofImage_releaseBuffer(buffer); }}
}};""".split("\n")

EXTRA_NATIVE = [line for target, count, body in (
    ("newBuffer", 1, ["auto buffer = std::make_shared<ofBuffer>();", "buffer->allocate(fromJS<size_t>(v[0]));",
                      "return toJS(buffers.add(std::move(buffer)));"]),
    ("releaseBuffer", 1, ["buffers.remove(fromJS<int>(v[0]));", "return {};"]),
    ("loadBuffer", 5, ["return toJS(object(store, v[0]).load(ofxChocPixels::find(buffers, v[1]), settings(v[2], v[3], v[4])));"]),
    ("loadFromBase64", 2, ["std::string bytes;", "auto& o = object(store, v[0]);",
                           "if (!choc::base64::decodeToContainer(bytes, fromJS<std::string>(v[1]))) return toJS(false);",
                           "return toJS(o.load(ofBuffer(bytes.data(), bytes.size())));"]),
    ("saveBuffer", 3, ["auto& o = object(store, v[0]);", "auto buffer = std::make_shared<ofBuffer>();",
                       "if (!o.save(*buffer, static_cast<ofImageFormat>(fromJS<int>(v[1])), static_cast<ofImageQualityType>(fromJS<int>(v[2]))))",
                       "    return toJS(-1);", "return toJS(buffers.add(std::move(buffer)));"]),
    ("loadPixels", 5, ["return toJS(ofLoadImage(ofxChocPixels::find(pixels, v[0]), of::filesystem::path(fromJS<std::string>(v[1])),",
                       "                        settings(v[2], v[3], v[4])));"]),
    ("savePixels", 3, ["return toJS(ofSaveImage(imagePixels(ofxChocPixels::find(pixels, v[0])), of::filesystem::path(fromJS<std::string>(v[1])),",
                       "                        static_cast<ofImageQualityType>(fromJS<int>(v[2]))));"]),
) for line in objects.register(f"_ofImage_{target}", count, body, ("store", "pixels", "buffers"))]

EXTRA_JS = """    static idOf(image) { return image.#id; }
    loadFromBase64(data) {
        if (typeof data !== "string") throw new TypeError("Invalid arguments for Image.loadFromBase64");
        return _ofImage_loadFromBase64(this.#id, data);
    }
    saveToBytes(format = of.IMAGE_FORMAT_PNG, quality = of.IMAGE_QUALITY_BEST) {
        if (!Number.isInteger(format) || format < 0 || format > 34 || ![0, 1, 2, 3, 4].includes(quality))
            throw new TypeError("Invalid arguments for Image.saveToBytes");
        const buffer = _ofImage_saveBuffer(this.#id, format, quality);
        if (buffer < 0) return null;
        try { return new Uint8Array(_ofxChoc_read("buffer", buffer)); }
        finally { _ofImage_releaseBuffer(buffer); }
    }""".split("\n")
EXTRA_TYPES = ["  /** The texture of this image. It follows later changes. */", "  getTexture(): OfTexture;",
               "  /** Load an encoded image, such as the bytes of a PNG file. */",
               f"  load(data: Uint8Array | Uint8ClampedArray | ArrayBuffer, settings?: {SETTINGS}): boolean;",
               "  /** Load image bytes from a base64-encoded string (e.g. OSC blob payloads). */",
               "  loadFromBase64(base64: string): boolean;",
               "  /** Encode as PNG or another of.IMAGE_FORMAT_*. Returns null if the format cannot store the image. */",
               "  saveToBytes(format?: number, quality?: 0 | 1 | 2 | 3 | 4): Uint8Array | null;",
               "  /** Allocate an RGBA image. */",
               "  allocate(w: number, h: number): this;",
               "  /** Capture the whole window. */",
               "  grabScreen(): this;",
               "  draw(rect: { x: number; y: number; width: number; height: number }): this;",
               "  setColor(x: number, y: number, r: number, g: number, b: number, a?: number): this;"]
FORMATS = ("BMP ICO JPEG JNG KOALA LBM MNG PBM PBMRAW PCD PCX PGM PGMRAW PNG PPM PPMRAW RAS TARGA TIFF WBMP PSD CUT "
           "XBM XPM DDS GIF HDR FAXG3 SGI EXR J2K JP2 PFM PICT RAW").split()
CONSTANTS = {**{f"IMAGE_{n}": i for i, n in enumerate(("GRAYSCALE", "COLOR", "COLOR_ALPHA", "UNDEFINED"))},
             **{f"IMAGE_QUALITY_{n}": i for i, n in enumerate(("BEST", "HIGH", "MEDIUM", "LOW", "WORST"))},
             **{f"IMAGE_FORMAT_{n}": i for i, n in enumerate(FORMATS)}, "IMAGE_FORMAT_IFF": 5}
EPILOGUE = ["globalThis._ofImage_id = Image.idOf;", "delete Image.idOf;", f"Object.assign(of, {{ {', '.join(f'{k}: {v}' for k, v in CONSTANTS.items())} }});",
            """of.loadImage = (pixels, path, settings = {}) => {
    if (!isPixels(pixels) || typeof path !== "string" || !isSettings(settings)) throw new TypeError("Invalid arguments for of.loadImage");
    return _ofImage_loadPixels(_ofPixels_id(pixels), path, ...flags(settings));
};
of.saveImage = (pixels, path, quality = 0) => {
    if (!isPixels(pixels) || typeof path !== "string" || ![0, 1, 2, 3, 4].includes(quality)) throw new TypeError("Invalid arguments for of.saveImage");
    return _ofImage_savePixels(_ofPixels_id(pixels), path, quality);
};"""]

RESULTS = {
    "ofColor": ("OfColor", "asColor", """const ofColor c = {};
return choc::value::createObject("", "r", int(c.r), "g", int(c.g), "b", int(c.b), "a", int(c.a));"""),
    "ofPixels": ("OfPixels", "_ofPixels_wrap", "return ofxChocPixels::share(pixels, {});"),
    "ofImageType": ("0 | 1 | 2 | 3", None, "return toJS(int({}));"),
}


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or "SrcType" in sig or f["js"] == "constructor" and "ofImage_<" in sig:
        return "skip: C++ copy, move and conversion operations, use clone"
    if "ofBuffer" in sig:
        return "skip: written by hand for typed arrays"
    if "PixelType *" in sig:
        return "skip: raw pointer, use of.Pixels"
    if "ofTexture" in sig:
        return "skip: written by hand in textureAccess.h"
    if name == "setCompression":
        return "skip: openFrameworks stores but never applies it"
    if name == "getPixels" and not sig.endswith("const"):
        return "skip: mutable reference"
    for old, new in (("ofColor_<PixelType>", "ofColor"), ("ofPixels_<PixelType>", "ofPixels")):
        f["result"] = f["result"].replace(old, new)
        for p in f["params"]:
            p["type"] = p["type"].replace(old, new)
    f["result"] = f["result"].removeprefix("const ").removesuffix(" &")
    for p in f["params"]:
        p["type"] = p["type"].replace("ofImage_<PixelType>", CPP)
    if name == "rotate90":
        f["params"][0]["name"] = "clockwiseTurns"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == CPP:
        return Argument(TS, f"{var} instanceof {NAME}", [f"{var}.#id"], f"object(store, {slot})")
    if base == "ofPixels":
        return Argument("OfPixels", f"isPixels({var})", [f"_ofPixels_id({var})"],
                        f"imagePixels(ofxChocPixels::find(pixels, {slot}))")
    if base == "ofImageLoadSettings":
        return Argument(SETTINGS, f"isSettings({var})", [f"flags({var})[{i}]" for i in range(3)],
                        f"settings({', '.join(f'v[{offset+i}]' for i in range(3))})")
    if base == "of::filesystem::path":
        return Argument("string", f'typeof {var} === "string"', [var],
                        f"of::filesystem::path(fromJS<std::string>({slot}))")
    if base == "ofImageType":
        return Argument("0 | 1 | 2", f"[0, 1, 2].includes({var})", [var],
                        f"static_cast<ofImageType>(fromJS<int>({slot}))")
    if param["name"] == "index":
        return Argument("number", f"Number.isInteger({var})", [var], f"channelIndex(o, numVal({slot}))")
    return None


def prepare(name):
    """Accept the arguments used by earlier versions of the runtime."""
    lines = []
    if name in ("allocate", "resize", "crop", "cropFrom", "grabScreen", "getColor", "setColor"):
        lines.append("a = integers(a);")
    if name == "load":
        lines += ["const data = bytes(a[0]);", "if (data && a.length <= 2) return loadBytes(this.#id, data, a[1]);"]
    if name == "allocate":
        lines.append("if (a.length === 2) a.push(of.IMAGE_COLOR_ALPHA);")
    if name == "grabScreen":
        lines.append("a = [a[0] ?? 0, a[1] ?? 0, a[2] ?? of.getWidth(), a[3] ?? of.getHeight(), ...a.slice(4)];")
    if name == "draw":
        lines.append("if (a.length === 1 && rect(a[0])) a = [a[0].x, a[0].y, a[0].width, a[0].height];")
    if name == "setColor":
        lines.append("if (a.length === 5 || a.length === 6) a = [a[0], a[1], { r: a[2], g: a[3], b: a[4], a: a[5] }];")
    return lines


def check(f, param, var):
    name, kind = f["name"], param["name"]
    if name in ("allocate", "grabScreen") and kind == "h" or name == "resize" and kind == "newHeight":
        return f"area(a[{int(var[2]) - 1}], {var})"
    if name in ("getColor", "setColor") and kind in ("x", "y"):
        return f"{var} >= 0 && {var} < this.get{'Width' if kind == 'x' else 'Height'}()"
    if name in ("crop", "cropFrom") and kind in ("w", "h"):
        start = f"a[{int(var[2]) - 2}]"
        source = "a[0]" if name == "cropFrom" else "this"
        return f"{start} >= 0 && {var} > 0 && {start} + {var} <= {source}.get{'Width' if kind == 'w' else 'Height'}()"
    if kind == "textureLocation":
        return f"{var} >= 0 && {var} < 32"
    return ""


def before(f):
    if f["name"] in ("mirror", "resize"):
        return ["if (!o.isAllocated()) return {};"]
    if f["name"] == "grabScreen":
        return ["// Reading textures can leave an alignment that breaks captures with an odd width.",
                "glPixelStorei(GL_PACK_ALIGNMENT, 4);"]
    return []


def after(f):
    return []


def expression(f, values):
    return f"{f['name']}(o, {values})" if f["name"] in ("allocate", "setImageType") else None


def replace(f, values):
    if f["name"] == "rotate90":
        # The native function loses BGR order.
        return ["if (!o.isAllocated()) return {};", f"o.getPixels() = pixels::rotated(std::as_const(o).getPixels(), {values});",
                "o.update();", "return {};"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
