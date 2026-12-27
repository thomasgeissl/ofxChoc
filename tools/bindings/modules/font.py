"""Native object adapter for ofTrueTypeFont."""
from emitters import objects
from model import Argument

NAME = "Font"
CPP = "ofxChocFonts::Font"
TS = "OfFont"
HEADER = "graphics/ofTrueTypeFont.h"
CLASS = "ofTrueTypeFont"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies share one texture.
STORES = (("ofPath", "paths"), ("ofMesh", "meshes"), ("ofPixels", "pixels"), ("ofTexture", "textures"))
INCLUDES = ("fontAccess.h", "pixelAccess.h")
NAMES = {"SANS": "sans-serif", "SERIF": "serif", "MONO": "monospace"}
DIRECTIONS = {"LEFT_TO_RIGHT": 0, "RIGHT_TO_LEFT": 1}

EXTRA_NATIVE = ()
PRELUDE = """const flag = v => typeof v === "boolean";
const isText = v => typeof v === "string";
const isName = v => isText(v) && !/\\p{Surrogate}/u.test(v);
const isSize = v => Number.isInteger(v) && v > 0 && v <= 65536;
const isAmount = v => Number.isFinite(v) && v >= 0;
const isDpi = v => v === 0 || isSize(v);
const isCode = v => Number.isInteger(v) && v >= 0 && v <= 0x10ffff;
const isCharacter = c => isCode(c) || isText(c) && [...c].length === 1;
const code = c => isText(c) ? c.codePointAt(0) : c;
const fields = {
    fontName: isName, fontSize: isSize, antialiased: flag, contours: flag, simplifyAmt: isAmount, dpi: isDpi,
    index: v => Number.isInteger(v) && v >= 0 && v <= 2147483647, direction: v => v === 0 || v === 1,
    ranges: v => Array.isArray(v) && Array.from(v).every(r => r && isCode(r.begin) && isCode(r.end) && r.begin <= r.end)
};
const isSettings = s => s !== null && typeof s === "object" && s.fontName !== undefined && s.fontSize !== undefined &&
    Object.entries(s).every(([k, v]) => Object.hasOwn(fields, k) && (v === undefined || fields[k](v)));
const asMesh = id => _ofMesh_wrap(id);
const asPaths = ids => ids.map(_ofPath_wrap);""".split("\n")
# Names used by earlier versions of the runtime.
EXTRA_JS = """    static idOf(font) { return font.#id; }
    getStringWidth(s) { return this.stringWidth(s); }
    getStringHeight(s) { return this.stringHeight(s); }""".split("\n")
EXTRA_TYPES = ["  /** The texture that contains all glyphs. */", "  getFontTexture(): OfTexture;",
               "  /** Same as stringWidth(). */", "  getStringWidth(s: string): number;",
               "  /** Same as stringHeight(). */", "  getStringHeight(s: string): number;"]
EPILOGUE = ["globalThis._ofFont_id = Font.idOf;", "delete Font.idOf;",
            "Object.assign(of, { " + ", ".join([*(f'TTF_{k}: "{v}"' for k, v in NAMES.items()), *(f"TTF_{k}: {v}" for k, v in DIRECTIONS.items())]) + " });"]

RESULTS = {
    "const ofRectangle &": ("OfRect", "asRect", "const auto r = {};\n"
                            'return choc::value::createObject("", "x", r.x, "y", r.y, "width", r.width, "height", r.height);'),
    "const ofPixels &": ("OfPixels", "_ofPixels_wrap", "return ofxChocPixels::share(pixels, {});"),
    "ofTexture": ("OfTexture", "_ofTexture_wrap", "return toJS(textures.add({}));"),
    "ofPath": ("OfPath", "_ofPath_wrap", "return toJS(paths.add(std::make_shared<ofPath>({})));"),
    "std::vector<ofPath>": ("OfPath[]", "asPaths", "const auto all = {};\n"
                            "return choc::value::createArray(uint32_t(all.size()), [&](uint32_t i) {{ return paths.add(std::make_shared<ofPath>(all[i])); }});"),
}
UNLOADED = ("load", "isLoaded", "drawString", "drawStringAsShapes", "setUseTexture", "isUsingTexture", "getNumCharacters",
            "getLetterSpacing", "setLetterSpacing", "getSpaceSize", "setSpaceSize")


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or f["js"] == "constructor" and "ofTrueTypeFont" in sig:
        return "skip: C++ copies share one texture"
    if name.startswith("~"):
        return "skip: destructor"
    if name == "hasFullCharacterSet":
        return "skip: always returns true. Use isValidGlyph()"
    if name in ("int26p6_to_dbl", "dbl_to_int26p6"):
        return "skip: FreeType number conversion"
    if name == "getFirstGlyphPosForTexture":
        return "skip: only describes the native getStringTexture()"
    if name == "getFontTexture":
        return "skip: written by hand as a view of the texture"
    if name == "getFontAtlasPixels":
        f["brief"] = "A copy of the image that contains all glyphs."
    if name == "getStringTexture":
        f["params"] = f["params"][:1]
    if name == "load" and len(f["params"]) > 1:
        f["params"][1]["optional"] = True
    f["result"] = f["result"].replace("std::size_t", "size_t")
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == "ofTrueTypeFontSettings":
        return Argument("OfFontSettings", f"isSettings({var})", [f"JSON.stringify({var})"], f"ofxChocFonts::parse(fromJS<std::string>({slot}))")
    if base.endswith("path"):
        return Argument("string", f"isName({var})", [var], f"fromJS<std::string>({slot})")
    if base in ("uint32_t", "std::uint32_t"):
        return Argument("string | number", f"isCharacter({var})", [f"code({var})"], f"fromJS<uint32_t>({slot})")
    return None


def prepare(name):
    return ["if (Number.isFinite(a[1])) a[1] = Math.trunc(a[1]);"] if name == "load" else []


def check(f, param, var):
    return {"fontsize": f"isSize({var})", "simplifyAmt": f"isAmount({var})", "dpi": f"isDpi({var})",
            "newDpi": f"isSize({var})"}.get(param["name"], "")


def before(f):
    if f["name"] == "getCharacterAsPoints":
        return ["o.requireContours();"]
    return [] if f["name"] in UNLOADED else ["o.requireLoaded();"]


def after(f):
    return []


def expression(f, values):
    return {"getStringAsPoints": f"o.shapes({values})", "getStringTexture": f"o.stringTexture({values})",
            "drawStringAsShapes": f"o.drawShapes({values})"}.get(f["name"])


def replace(f, values):
    if f["name"] == "load":
        settings = values if "ofTrueTypeFontSettings" in f["signature"] else f"ofxChocFonts::settings({values})"
        return [f"return toJS(o.loadChecked({settings}));"]
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
