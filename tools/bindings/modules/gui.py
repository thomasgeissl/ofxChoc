"""Functions of ofxGui.h, which change the look of panels created later."""
NAME = "Gui"
HEADER = "addons/ofxGui/src/ofxGui.h"
OBJECT = "ofx"
INCLUDES = ("guiAccess.h",)
ENUMS = ("ofEventOrder",)
PRELUDE = ["const color = c => c && [c.r, c.g, c.b, c.a ?? 255].every(v => Number.isFinite(v) && v >= 0 && v <= 255);"]
ALIASES = """ofx.guiSetFont = (path, size, antialiased = true, fullCharacterSet = true, dpi = 0) => {
    if (typeof path !== "string" || path.includes("\\0") || !Number.isInteger(size) || size < 1 || size > 1000 ||
        typeof antialiased !== "boolean" || typeof fullCharacterSet !== "boolean" || !Number.isInteger(dpi) || dpi < 0 || dpi > 1000)
        throw new TypeError("Invalid arguments for ofx.guiSetFont");
    return _ofxGui_setFont(path, size, antialiased, fullCharacterSet, dpi);
};
ofx.guiSetBitmapFont = () => _ofxGui_setBitmapFont();""".split("\n")
EXTRA_TYPES = """  /** Use a font for all panels. Returns false and uses the bitmap font if it cannot be loaded. */
  guiSetFont(path: string, size: number, antialiased?: boolean, fullCharacterSet?: boolean, dpi?: number): boolean;
  /** Use the default font again. */
  guiSetBitmapFont(): void;""".split("\n")


def policy(f):
    if f["name"] in ("ofxGuiSetFont", "ofxGuiSetBitmapFont"):
        return "skip: written by hand, reports missing fonts and updates all panels"
    return "generated"


def prepare(method, overloads, js):
    if method in ("guiSetTextPadding", "guiSetDefaultWidth", "guiSetDefaultHeight"):
        lowest = 0 if method == "guiSetTextPadding" else 1
        js.append(f'    if (!Number.isInteger(a[0]) || a[0] < {lowest}) throw new TypeError("Invalid arguments for ofx.{method}");')
