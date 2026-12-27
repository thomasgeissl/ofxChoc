NAME = "Graphics"
HEADER = "graphics/ofGraphics.h"
PRELUDE = [
    'const vec2 = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.z === undefined;',
    'const vec3 = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);',
    'const rect = p => vec2(p) && Number.isFinite(p.width) && Number.isFinite(p.height);',
    'const color = c => c && [c.r,c.g,c.b,c.a ?? 255].every(n => Number.isFinite(n) && n >= 0 && n <= 255);',
    'const asRect = r => new of.Rect(r.x,r.y,r.width,r.height);',
    'const asColor = c => new of.Color(c.r,c.g,c.b,c.a);',
]
ALIASES = []
# C++ instead of the JavaScript in prepare(), see directCalls.h
DIRECT = {"clear": ["if (a.size == 3 || (a.size == 1 && a.isNumber(0))) a.push(0);"],
          "rotateDeg": ["if (a.size == 2) a.push(0);", "if (a.size == 3) a.replaceMissing(2, 0);", "if (a.size == 3) a.push(1);"]}
EXTRA_TYPES = ["  clear(brightness: number): void;", "  rotateDeg(degrees: number, x: number, y?: number): void;"]
ENUMS = ("ofFillFlag", "ofRectMode", "ofGradientMode", "ofBlendMode", "ofDrawBitmapMode",
         "ofMatrixMode", "ofPolyWindingMode", "ofHandednessType",
         "ofPrimitiveMode", "ofPolyRenderMode")


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name == "ofToString":
        return "skip: forward declaration from utils"
    if "ofOrientation" in sig:
        return "skip: window orientation enum"
    if "ofStyle" in sig:
        return "skip: native style object"
    if "float *" in sig:
        return "skip: prefer typed matrix overload"
    if "std::vector<ofVec" in sig:
        return "skip: equivalent GLM point array"
    if "std::vector<glm::" in sig:
        return "point array"
    if "ofShortColor" in sig or ("ofFloatColor &" in sig and name in ("ofSetColor", "ofClear")):
        return "skip: use byte color or explicit float color API"
    if "const T &" in sig and sig != "void (const T &, float, float)":
        return "skip: equivalent string overload"
    return "generated"


def prepare(method, overloads, js):
    if method == "clear":
        js.append("    if (a.length === 3) a.push(0);")
        js.append("    if (a.length === 1 && Number.isFinite(a[0])) a.push(0);")
    if method == "rotateDeg":
        js.append("    if (a.length === 2 || a.length === 3) a = [a[0], a[1], a[2] ?? 0, 1];")
