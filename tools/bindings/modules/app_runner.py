NAME = "AppRunner"
HEADER = "app/ofAppRunner.h"
ENUMS = ("ofWindowMode", "ofOrientation", "ofTimeMode")
ENUM_NAMES = {"System": "TIME_MODE_SYSTEM", "FixedRate": "TIME_MODE_FIXED_RATE",
              "Filtered": "TIME_MODE_FILTERED"}
PRELUDE = [
    'const asVec = p => new of.Vec2(p.x, p.y);',
    'const asRect = r => new of.Rect(r.x, r.y, r.width, r.height);',
]
ALIASES = []
DIRECT = {}
EXTRA_TYPES = []

HOST = {"ofInit", "ofSetupOpenGL", "ofCreateWindow", "ofGetMainLoop", "ofSetMainLoop",
        "ofRunApp", "ofRunMainLoop", "ofSetCurrentRenderer"}


def policy(f):
    name = f["name"]
    if name in HOST:
        return "skip: runtime owns application, renderer and main loop"
    if name in ("ofRandomWidth", "ofRandomHeight", "ofGetFrameNum"):
        return "skip: already registered by math or utils"
    if name in ("ofGetClipboardString", "ofSetClipboardString"):
        return "skip: system clipboard access"
    if f["result"] not in ("void", "bool", "float", "double", "int", "uint64_t",
                            "ofTimeMode", "ofOrientation", "glm::vec2", "ofRectangle"):
        return "skip: native handle or object"
    return "generated"


def prepare(method, overloads, js):
    if method == "getFixedStepForFps":
        js.append('    if (!(a[0] > 0 && a[0] <= 1e9 && 1e9/a[0] <= Number.MAX_SAFE_INTEGER)) throw new RangeError("Invalid FPS");')
    if method == "setWindowShape":
        js.append('    if (a.some(n => !Number.isInteger(n) || n <= 0)) throw new RangeError("Expected positive window dimensions");')
    if method == "setTimeModeFiltered":
        js.append('    if (a[0] !== undefined && !(a[0] >= 0 && a[0] <= 1)) throw new RangeError("Expected alpha in [0, 1]");')
    if method == "setFrameRate":
        js.append('    if (a[0] < 0) throw new RangeError("Expected nonnegative FPS");')
