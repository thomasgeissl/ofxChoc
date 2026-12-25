"""Native object adapter for ofTexture."""
from emitters import objects
from model import Argument

NAME = "Texture"
CPP = "ofTexture"
TS = "OfTexture"
HEADER = "gl/ofTexture.h"
CLASS = "ofTexture"
VERTEX = "glm::vec3"
STORE = "ofxChocTextures::Store"
CLONE = False  # C++ copies share one OpenGL texture.
STORES = (("ofPixels", "pixels"), ("ofBuffer", "buffers"), ("ofMesh", "meshes"))
INCLUDES = ("textureStore.h", "pixelAccess.h")

# The OpenGL names that the texture, FBO and shader functions accept.
FORMATS = {"R8": 0x8229, "R16": 0x822A, "R16F": 0x822D, "R32F": 0x822E,
           "RG8": 0x822B, "RG16": 0x822C, "RG16F": 0x822F, "RG32F": 0x8230,
           "RGB8": 0x8051, "RGB16": 0x8054, "RGB16F": 0x881B, "RGB32F": 0x8815,
           "RGBA8": 0x8058, "RGBA16": 0x805B, "RGBA16F": 0x881A, "RGBA32F": 0x8814}
CHANNELS = {"RED": 0x1903, "RG": 0x8227, "RGB": 0x1907, "RGBA": 0x1908, "BGR": 0x80E0, "BGRA": 0x80E1}
FILTERS = {"NEAREST": 0x2600, "LINEAR": 0x2601, "NEAREST_MIPMAP_NEAREST": 0x2700, "LINEAR_MIPMAP_NEAREST": 0x2701,
           "NEAREST_MIPMAP_LINEAR": 0x2702, "LINEAR_MIPMAP_LINEAR": 0x2703}
WRAPS = {"REPEAT": 0x2901, "MIRRORED_REPEAT": 0x8370, "CLAMP_TO_EDGE": 0x812F, "CLAMP_TO_BORDER": 0x812D}
SWIZZLES = {f"TEXTURE_SWIZZLE_{c}": 0x8E42 + i for i, c in enumerate("RGBA")}
SOURCES = {"RED": 0x1903, "GREEN": 0x1904, "BLUE": 0x1905, "ALPHA": 0x1906, "ZERO": 0, "ONE": 1}
DEPTHS = {"DEPTH_COMPONENT16": 0x81A5, "DEPTH_COMPONENT24": 0x81A6, "DEPTH_COMPONENT32": 0x81A7, "DEPTH_COMPONENT32F": 0x8CAC}
TARGETS = {"TEXTURE_2D": 0x0DE1, "TEXTURE_RECTANGLE": 0x84F5}
CONSTANTS = {f"GL_{k}": v for group in (FORMATS, CHANNELS, FILTERS, WRAPS, SWIZZLES, SOURCES, DEPTHS, TARGETS)
             for k, v in group.items()}
INTERNAL = [*FORMATS.values(), CHANNELS["RGB"], CHANNELS["RGBA"]]
FIELDS = {"textureID": "int", "textureTarget": "int", "glInternalFormat": "int", "width": "double", "height": "double",
          "tex_w": "double", "tex_h": "double", "tex_t": "double", "tex_u": "double", "bFlipTexture": "bool",
          "minFilter": "int", "magFilter": "int", "wrapModeHorizontal": "int", "wrapModeVertical": "int"}

PRELUDE = f"""const isPixels = p => p instanceof Pixels;
const size = (w, h) => Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0;
const channels = {{ {', '.join(f'{v}: {n}' for v, n in zip(CHANNELS.values(), (1, 2, 3, 4, 3, 4)))} }};
const elements = d => d instanceof Uint8Array || d instanceof Uint8ClampedArray ? 1 : d instanceof Uint16Array ? 2 : d instanceof Float32Array ? 4 : 0;""".split("\n")

EXTRA_NATIVE = [line for target, count, body in (
    ("isAllocated", 1, ["return toJS(store.isAllocated(fromJS<int>(v[0])));"]),
    ("loadPixels", 2, ["const bool owned = !store.views.count(fromJS<int>(v[0]));",
                       "ofxChocTextures::load(object(store, v[0]), owned, ofxChocPixels::find(pixels, v[1]));", "return {};"]),
    ("newBuffer", 1, ["auto buffer = std::make_shared<ofBuffer>();", "buffer->allocate(fromJS<size_t>(v[0]));",
                      "return toJS(buffers.add(std::move(buffer)));"]),
    ("releaseBuffer", 1, ["buffers.remove(fromJS<int>(v[0]));", "return {};"]),
    ("loadBuffer", 6, ["const bool owned = !store.views.count(fromJS<int>(v[0]));",
                       "ofxChocTextures::load(object(store, v[0]), owned, ofxChocPixels::find(buffers, v[1]), fromJS<int>(v[2]),",
                       "                      fromJS<int>(v[3]), GLenum(fromJS<int>(v[4])), fromJS<int>(v[5]));", "return {};"]),
    ("readToPixels", 2, ["ofxChocTextures::read(object(store, v[0]), ofxChocPixels::find(pixels, v[1]));", "return {};"]),
    ("readToFloats", 1, ["return toJS(buffers.add(ofxChocTextures::readFloats(object(store, v[0]))));"]),
) for line in objects.register(f"_ofTexture_{target}", count, body, ("store", "pixels", "buffers"))]

EXTRA_JS = """    loadData(data, w, h, format) {
        if (isPixels(data) && w === undefined) { _ofTexture_loadPixels(this.#id, _ofPixels_id(data)); return this; }
        const bytes = elements(data);
        if (!bytes || !size(w, h)) throw new TypeError("Invalid arguments for Texture.loadData");
        format ??= [0, of.GL_RED, of.GL_RG, of.GL_RGB, of.GL_RGBA][data.length / (w * h)];
        if (channels[format] * w * h !== data.length) throw new TypeError("Texture.loadData needs width * height * channels values");
        const buffer = _ofTexture_newBuffer(data.byteLength);
        try {
            _ofxChoc_write("buffer", buffer, data.buffer, data.byteOffset, data.byteLength);
            _ofTexture_loadBuffer(this.#id, buffer, w, h, format, bytes);
        } finally { _ofTexture_releaseBuffer(buffer); }
        return this;
    }
    readToPixels(pixels = new Pixels()) {
        if (!isPixels(pixels)) throw new TypeError("Texture.readToPixels needs of.Pixels");
        _ofTexture_readToPixels(this.#id, _ofPixels_id(pixels));
        return pixels;
    }
    readToFloats() {
        const buffer = _ofTexture_readToFloats(this.#id);
        try { return new Float32Array(_ofxChoc_read("buffer", buffer)); }
        finally { _ofTexture_releaseBuffer(buffer); }
    }
    isAllocated() { return _ofTexture_isAllocated(this.#id); }
    static idOf(texture) { return texture.#id; }""".split("\n")
EXTRA_TYPES = ["  /** False as long as the image, FBO or video that owns the texture has none. */",
               "  isAllocated(): boolean;",
               "  /** Load pixels. Allocates the texture if it has another size. */",
               "  loadData(pixels: OfPixels): this;",
               "  /**",
               "   * Load raw values, for example floats for a shader. The number of channels is",
               "   * data.length / (w * h). Pass a format such as of.GL_BGRA for another order.",
               "   */",
               "  loadData(data: Uint8Array | Uint8ClampedArray | Uint16Array | Float32Array, w: number, h: number, format?: number): this;",
               "  /** Copy the texture to the given or new pixels, which are returned. */",
               "  readToPixels(pixels?: OfPixels): OfPixels;",
               "  /** Copy the texture to floats, width * height * channels values. */",
               "  readToFloats(): Float32Array;",
               "  /** Allocate a GL_RGBA8 texture. */",
               "  allocate(w: number, h: number): this;",
               "  draw(rect: { x: number; y: number; width: number; height: number }): this;"]
EPILOGUE = ["globalThis._ofTexture_id = Texture.idOf;", "delete Texture.idOf;", "globalThis._ofTexture_wrap = wrap;"]

RESULTS = {
    "glm::vec2": ("OfVec2", "asVec2", 'const auto p = {};\nreturn choc::value::createObject("", "x", p.x, "y", p.y);'),
    "ofMesh": ("OfMesh", "_ofMesh_wrap", "return toJS(meshes.add(std::make_shared<ofMesh>({})));"),
    "glm::mat4": ("number[]", None, "const auto m = {};\nreturn choc::value::createArray(16, [&](uint32_t i) {{ return m[int(i / 4)][int(i % 4)]; }});"),
    "TextureData": ("OfTextureData", None, "const auto& d = {};\nreturn choc::value::createObject(\"\", "
                    + ", ".join(f'"{k}", {t}(d.{k})' for k, t in FIELDS.items()) + ");"),
}
PRELUDE.append("const asVec2 = p => new of.Vec2(p.x, p.y);")


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or f["js"] == "constructor" and "ofTexture" in sig:
        return "skip: C++ copies share one OpenGL texture"
    if "ofBufferObject" in sig:
        return "skip: buffer objects are not exposed"
    if "ofShortPixels" in sig or "ofFloatPixels" in sig:
        return "skip: use loadData with a typed array, or readToFloats"
    if name in ("loadData", "readToPixels"):
        return "skip: written by hand for of.Pixels and typed arrays"
    if name == "allocate" and ("ofTextureData" in sig or sig.count("int") >= 5):
        return "skip: texture data and upload formats have no use without native data"
    if name == "getTextureData":
        if not sig.endswith("const"):
            return "skip: mutable reference"
        f["result"] = "TextureData"
    if name == "setUseExternalTextureID" or name == "bindAsImage":
        return "skip: raw OpenGL names and image units"
    if name == "isAllocated":
        return "skip: written by hand, false if the owner has no texture yet"
    if name == "getAlphaMask":
        return "skip: raw pointer"
    if name == "setCompression":
        return "skip: openFrameworks stores but never applies it"
    f["result"] = f["result"].removeprefix("const ").removesuffix(" &")
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    name = param["name"]
    if base == CPP:
        return Argument(TS, f"{var} instanceof {NAME}", [f"{var}.#id"], f"ofxChocTextures::mask(store, {slot}, o)")
    if base == "ofPixels":
        return Argument("OfPixels", f"isPixels({var})", [f"_ofPixels_id({var})"], f"ofxChocPixels::find(pixels, {slot})")
    values = {"glInternalFormat": INTERNAL, "minFilter": FILTERS.values(), "magFilter": list(FILTERS.values())[:2],
              "wrapModeHorizontal": WRAPS.values(), "wrapModeVertical": WRAPS.values(),
              "srcSwizzle": SWIZZLES.values(), "dstChannel": SOURCES.values()}.get(name)
    if values:
        return Argument("number", f"{list(values)}.includes({var})", [var], f"fromJS<int>({slot})")
    return None


def prepare(name):
    lines = []
    if name == "allocate":
        lines.append("if (a.length === 2 && size(a[0], a[1])) a.push(of.GL_RGBA8);")
    if name == "draw":
        lines.append("if (a.length === 1 && rect(a[0])) a = [a[0].x, a[0].y, a[0].width, a[0].height];")
    return lines


def check(f, param, var):
    if f["name"] in ("allocate", "loadScreenData") and param["name"] == "h":
        return f"size(a[{int(var[2]) - 1}], {var})"
    if param["name"] == "textureLocation":
        return f"{var} >= 0 && {var} < 32"
    return ""


def before(f):
    name = f["name"]
    if name in ("allocate", "clear", "loadScreenData"):
        lines = ["ofxChocTextures::requireOwned(store, v[0]);"]
        if name == "loadScreenData":
            lines += ["ofxChocTextures::requireAllocated(o);",
                      "if (fromJS<int>(v[3]) > o.texData.tex_w || fromJS<int>(v[4]) > o.texData.tex_h)",
                      '    throw std::out_of_range("Screen area is larger than the texture");']
        return lines
    if name in ("setSwizzle", "setRGToRGBASwizzles", "getQuad") or f["signature"].count("glm::vec3") == 4:
        return ["ofxChocTextures::requireAllocated(o);"]
    if name == "generateMipmap":
        return ["ofxChocTextures::requireAllocated(o);", 'ofxChocTextures::require2D(o, "Mipmapping");']
    if name == "enableMipmap":
        return ['ofxChocTextures::require2D(o, "Mipmapping");']
    if name == "setTextureWrap":
        repeats = " || ".join(f"fromJS<int>(v[{i}]) == GL_{w}" for i in (1, 2) for w in ("REPEAT", "MIRRORED_REPEAT"))
        return [f'if ({repeats}) ofxChocTextures::require2D(o, "Repetition");']
    if name == "setTextureMinMagFilter":
        return ["if (fromJS<int>(v[1]) > GL_LINEAR && !o.hasMipmap())",
                '    throw std::runtime_error("Call generateMipmap() before setting a mipmap filter");']
    return []


def after(f):
    return []


def expression(f, values):
    if f["name"] == "getTextureData":
        return "o.texData"  # The native getter logs an error for empty textures.
    return None


def replace(f, values):
    if f["name"] == "allocate":
        if "ofPixels" in f["signature"]:
            pixels, _, rectangle = values.partition(", fromJS")
            rectangle = "fromJS" + rectangle if rectangle else "ofGetUsingArbTex()"
            return ["ofxChocTextures::requireOwned(store, v[0]);", f"const auto& source = {pixels};",
                    'if (!source.isAllocated()) throw std::runtime_error("Pixels are not allocated");',
                    "ofxChocTextures::requireSize(source.getWidth(), source.getHeight());",
                    f"o.allocate(source, {rectangle});", "glPixelStorei(GL_UNPACK_ALIGNMENT, 4);", "return {};"]
        if values.count("fromJS") == 3:
            values += ", ofGetUsingArbTex()"
        return ["ofxChocTextures::requireOwned(store, v[0]);", f"ofxChocTextures::allocate(o, {values});", "return {};"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
