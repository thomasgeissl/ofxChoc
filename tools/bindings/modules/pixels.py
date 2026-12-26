"""Native object adapter for ofPixels."""
from emitters import objects
from model import Argument

NAME = "Pixels"
CPP = "ofPixels"
TS = "OfPixels"
HEADER = "graphics/ofPixels.h"
CLASS = "ofPixels_"
VERTEX = "glm::vec3"
FORMATS = ("gray", "gray_alpha", "rgb", "bgr", "rgba", "bgra")
UNALLOCATED = "if (!o.isAllocated()) return {};"

DIRECT = {}
HELPERS = """// The native resize functions read past the source when enlarging more than
// twice, and do not implement bilinear interpolation.
inline void resample(const ofPixels& src, ofPixels& dst, ofInterpolationMethod method) {
    struct Taps { size_t offset[4]; float weight[4]; };
    const int count = method == OF_INTERPOLATE_NEAREST_NEIGHBOR ? 1 : method == OF_INTERPOLATE_BILINEAR ? 2 : 4;
    auto plan = [&](size_t from, size_t to, size_t step) {
        std::vector<Taps> result(to);
        for (size_t i = 0; i < to; ++i) {
            const double x = (i + 0.5) * from / to - (count == 1 ? 0 : 0.5);
            const double base = std::floor(x);
            const float t = float(x - base);
            auto& taps = result[i];
            if (count == 1) taps.weight[0] = 1;
            if (count == 2) { taps.weight[0] = 1 - t; taps.weight[1] = t; }
            if (count == 4) { // Catmull-Rom spline
                taps.weight[0] = ((2 - t) * t - 1) * t / 2;
                taps.weight[1] = ((3 * t - 5) * t * t + 2) / 2;
                taps.weight[2] = ((4 - 3 * t) * t + 1) * t / 2;
                taps.weight[3] = (t - 1) * t * t / 2;
            }
            for (int k = 0; k < count; ++k)
                taps.offset[k] = size_t(glm::clamp(base + k - (count == 4), 0.0, double(from - 1))) * step;
        }
        return result;
    };
    const size_t channels = src.getNumChannels();
    const auto columns = plan(src.getWidth(), dst.getWidth(), channels);
    const auto rows = plan(src.getHeight(), dst.getHeight(), src.getWidth() * channels);
    const auto* in = src.getData();
    auto* out = dst.getData();
    for (const auto& row : rows)
        for (const auto& column : columns)
            for (size_t c = 0; c < channels; ++c) {
                float sum = 0;
                for (int y = 0; y < count; ++y)
                    for (int x = 0; x < count; ++x)
                        sum += row.weight[y] * column.weight[x] * in[row.offset[y] + column.offset[x] + c];
                *out++ = (unsigned char)(glm::clamp(sum, 0.f, 255.f) + 0.5f);
            }
}
// The native rotation loses BGR order and writes to null for gray with alpha.
inline ofPixels rotated(const ofPixels& o, int turns) {
    ofPixels result = o;
    turns = (turns % 4 + 4) % 4;
    if (turns == 2) result.mirror(true, true);
    if (turns % 2 == 0) return result;
    const size_t w = o.getWidth(), h = o.getHeight(), channels = o.getNumChannels();
    result.allocate(h, w, o.getPixelFormat());
    for (size_t y = 0; y < h; ++y)
        for (size_t x = 0; x < w; ++x) {
            const size_t to = turns == 1 ? x * h + h - 1 - y : (w - 1 - x) * h + y;
            std::copy_n(o.getData() + (y * w + x) * channels, channels, result.getData() + to * channels);
        }
    return result;
}
// The native conversion swaps red and blue for BGR and mixes gray with alpha.
inline void setNumChannels(ofPixels& o, size_t channels) {
    if (!o.isAllocated() || channels == o.getNumChannels()) return;
    const auto format = o.getPixelFormat();
    if (format == OF_PIXELS_BGR || format == OF_PIXELS_BGRA) o.swapRgb();
    if (format != OF_PIXELS_GRAY_ALPHA) {
        o.setNumChannels(channels);
        return;
    }
    ofPixels result;
    result.allocate(o.getWidth(), o.getHeight(), channels);
    for (size_t i = 0; i < o.getWidth() * o.getHeight(); ++i)
        result.setColor(i * channels, o.getColor(i * 2));
    o = std::move(result);
}""".split("\n")

PRELUDE = f"""const formats = {list(FORMATS)};
const asFormat = i => formats[i] ?? null;
const bytes = d => ArrayBuffer.isView(d) && d.BYTES_PER_ELEMENT === 1 ? d :
    Array.isArray(d) && Array.from(d).every(Number.isFinite) ? Uint8ClampedArray.from(d) : null;""".split("\n")
EXTRA_NATIVE = ()
EXTRA_JS = """    getData() { return new Uint8ClampedArray(_ofxChoc_read("pixels", this.#id)); }
    static idOf(pixels) { return pixels.#id; }
    setData(data) {
        const d = bytes(data);
        if (!d || d.length !== this.size()) throw new TypeError("Pixels.setData needs " + this.size() + " bytes");
        _ofxChoc_write("pixels", this.#id, d.buffer, d.byteOffset, d.length);
        return this;
    }
    setFromPixels(data, w, h, format) {
        const d = bytes(data);
        const channels = formats.includes(format) ? [1, 2, 3, 3, 4, 4][formats.indexOf(format)] : format;
        if (!d || d.length !== w * h * channels) throw new TypeError("Invalid arguments for Pixels.setFromPixels");
        return this.allocate(w, h, format).setData(d);
    }""".split("\n")
DATA = "Uint8Array | Uint8ClampedArray | readonly number[]"
EXTRA_TYPES = ["  /** Copy all channels. Write changes back with setData(). */",
               "  getData(): Uint8ClampedArray;",
               "  /** Replace all channels. The size must match size(). */",
               f"  setData(data: {DATA}): this;",
               f"  setFromPixels(data: {DATA}, w: number, h: number, channelsOrFormat: number | OfPixelFormat): this;"]
# Lets handwritten modules exchange pixels.
EPILOGUE = [*(f'of.PIXELS_{name.upper()} = "{name}";' for name in FORMATS),
            "of.INTERPOLATE_NEAREST_NEIGHBOR = 1;", "of.INTERPOLATE_BILINEAR = 2;", "of.INTERPOLATE_BICUBIC = 3;",
            "globalThis._ofPixels_wrap = wrap;", "globalThis._ofPixels_id = Pixels.idOf;", "delete Pixels.idOf;"]

RESULTS = {
    "ofColor": ("OfColor", "asColor", """const ofColor c = {};
return choc::value::createObject("", "r", int(c.r), "g", int(c.g), "b", int(c.b), "a", int(c.a));"""),
    "ofPixelFormat": ("OfPixelFormat | null", "asFormat", "return toJS(int({}));"),
}


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if "&&" in sig or "SrcType" in sig or name == "operator=" or f["js"] == "constructor" and f["params"]:
        return "skip: C++ copy and move operations, use clone"
    if name in ("getData", "setFromPixels"):
        return "skip: written by hand for typed arrays"
    if name == "operator[]":
        return "skip: use getData and setData"
    if "PixelType *" in sig:
        return "skip: raw pointer"
    if "ofImageType" in sig:
        return "skip: use the number of channels"
    if name in ("getPlane", "getNumPlanes"):
        return "skip: planar formats are not supported"
    if "iterator" in f["result"] or any(kind in f["result"] for kind in ("Line", "Pixels ", "ConstPixels")) or f["result"] == "Pixels":
        return "skip: native iterators"
    for p in f["params"]:
        p["type"] = p["type"].replace("ofColor_<PixelType>", "ofColor").replace("ofPixels_<PixelType>", CPP)
    f["result"] = f["result"].replace("ofColor_<PixelType>", "ofColor")
    if name == "rotate90To" or name == "rotate90":
        f["params"][-1]["name"] = "clockwiseTurns"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == CPP:
        return Argument(TS, f"{var} instanceof {NAME}", [f"{var}.#id"], f"object(store, {slot})")
    if base == "PixelType":
        return Argument("number", f"Number.isFinite({var})", [f"Math.max(0, Math.min(255, {var}))"],
                        f"static_cast<unsigned char>(numVal({slot}))", "double", value="static_cast<unsigned char>(Channels::clamp({}))")
    if base == "ofPixelFormat":
        return Argument("OfPixelFormat", f"formats.includes({var})", [f"formats.indexOf({var})"],
                        f"static_cast<ofPixelFormat>(fromJS<int>({slot}))")
    return None


def check(f, param, var):
    name, kind = f["name"], param["name"]
    if name == "allocate" and kind == "h" or name == "resize" and kind == "dstHeight":
        return f"a[0] > 0 && {var} > 0 && a[0] * {var} <= 268435456"
    if name == "allocate" and kind == "channels":
        return f"{var} >= 1 && {var} <= 4"
    if name == "setNumChannels":
        return f"[1, 3, 4].includes({var})"
    if kind == "channel":
        return f"{var} < this.getNumChannels()"
    if kind == "channelPixels":
        return f"{var}.getNumChannels() === 1 && {var}.getWidth() === this.getWidth() && {var}.getHeight() === this.getHeight()"
    if name in ("getColor", "setColor", "getPixelIndex"):
        if kind == "index":
            return f"{var} < this.size() && {var} + this.getNumChannels() <= this.size()"
        if kind in ("x", "y"):
            return f"{var} < this.get{'Width' if kind == 'x' else 'Height'}()"
    if name in ("crop", "cropTo") and kind in ("width", "height"):
        start = f"a[{int(var[2]) - 2}]"
        return f"{var} > 0 && {start} + {var} <= this.get{kind.capitalize()}()"
    return ""


def prepare(name):
    return []


def expression(f, values):
    return None


def require(f, param, i):
    """The checks of the methods that JavaScript calls directly."""
    name = param["name"]
    if name == "index":
        return f"v{i} < o.size() && v{i} + o.getNumChannels() <= o.size()"
    if name in ("x", "y"):
        return f"v{i} < o.get{'Width' if name == 'x' else 'Height'}()"
    if name == "channel":
        return f"v{i} < o.getNumChannels()"
    if f["name"] == "crop":
        return f"v{i} > 0 && v{i - 2} + v{i} <= o.get{name.capitalize()}()"
    raise ValueError(f"No C++ check for {name} of Pixels.{f['js']}")


def before(f):
    return []


def after(f):
    # The native function leaves new memory uninitialized.
    return ["o.set(0);"] if f["name"] == "allocate" else []


def replace(f, values):
    """C++ bodies for native functions that are unsafe or incomplete."""
    name = f["name"]
    if name == "resize":
        return [UNALLOCATED.replace("{}", "toJS(false)"), "ofPixels result;",
                "result.allocate(fromJS<size_t>(v[1]), fromJS<size_t>(v[2]), o.getPixelFormat());",
                f"resample(o, result, {'static_cast<ofInterpolationMethod>(fromJS<int>(v[3]))' if values.count('fromJS') == 3 else 'OF_INTERPOLATE_NEAREST_NEIGHBOR'});",
                "o = std::move(result);", "return toJS(true);"]
    if name == "resizeTo":
        return ["auto& dst = object(store, v[1]);",
                "if (!o.isAllocated() || !dst.isAllocated() || o.getNumChannels() != dst.getNumChannels()) return toJS(false);",
                "if (&dst == &o) return toJS(true);",
                f"resample(o, dst, {'static_cast<ofInterpolationMethod>(fromJS<int>(v[2]))' if 'fromJS' in values else 'OF_INTERPOLATE_NEAREST_NEIGHBOR'});",
                "return toJS(true);"]
    if name == "rotate90":
        return [UNALLOCATED, "o = rotated(o, fromJS<int>(v[1]));", "return {};"]
    if name == "rotate90To":
        return [UNALLOCATED, "object(store, v[1]) = rotated(o, fromJS<int>(v[2]));", "return {};"]
    if name == "mirrorTo":
        # The native function skips the middle column of odd widths.
        return [UNALLOCATED, "ofPixels result = o;", "result.mirror(fromJS<bool>(v[2]), fromJS<bool>(v[3]));",
                "object(store, v[1]) = std::move(result);", "return {};"]
    if name == "setNumChannels":
        return ["setNumChannels(o, fromJS<size_t>(v[1]));", "return {};"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
