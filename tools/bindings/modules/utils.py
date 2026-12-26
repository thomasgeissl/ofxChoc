NAME = "Utils"
HEADER = "utils/ofUtils.h"
ENUMS = ("ofTargetPlatform",)
PRELUDE = []
ALIASES = []
DIRECT = {}
EXTRA_TYPES = ["  toString(): string;"]
SKIP = {
    "ofSystem": "shell execution",
    "ofLaunchBrowser": "external browser",
    "ofSleepMillis": "blocks the render thread",
    "ofSaveScreen": "file output",
    "ofSaveFrame": "file output",
    "ofSaveViewport": "file output",
    "ofShuffle": "generic iterator arguments",
    "ofTo": "requires an explicit C++ target type",
    "ofFromString": "use typed conversions",
    "ofToChar": "native byte, use UTF-8 helpers",
    "ofBinaryToChar": "native byte, use binaryToString",
    "ofHexToChar": "native byte, use hexToString",
}


def policy(f):
    name, sig = f["name"], f["signature"]
    if name.startswith("ofUTF8"):
        f["js"] = "utf8" + name[6:]
    if f["deprecated"]:
        return "skip: deprecated"
    if name in SKIP:
        return "skip: " + SKIP[name]
    if "vector<T>" in sig:
        return "skip: generic STL container"
    if "const char *" in sig:
        return "skip: equivalent string overload"
    if sig.startswith("void (std::string &"):
        return "string edit"
    return "generated"


def prepare(method, overloads, js):
    if method in ("stringReplace", "stringTimesInString"):
        js.append('    if (a[1] === "") throw new RangeError("Empty search string");')
    if method in ("binaryToInt", "binaryToFloat", "binaryToString"):
        js.append('    if (typeof a[0] === "string" && /[^01]/.test(a[0])) throw new TypeError("Expected binary digits");')
    if method == "toString":
        js.append('    if (a.length === 0) return "[object Object]";')
        js.append('    if (a.slice(1, 3).some(n => typeof n === "number" && (!Number.isInteger(n) || n < 0 || n > 4096))) throw new RangeError("Invalid width or precision");')
    if method == "utf8Substring":
        js.append('    if (typeof a[0] === "string" && Number.isSafeInteger(a[1]) && a[1] >= 0 && a[2] === 0 && a.length === 3) return "";')
