"""Native object adapter for ofFile."""
from emitters import objects
from model import Argument

NAME = "File"
CPP = "ofxChocFiles::File"
TS = "OfFile"
HEADER = "utils/ofFileUtils.h"
CLASS = "ofFile"
TARGET = "of.File"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies cannot share an open file.
INCLUDES = ("fileAccess.h",)
STORES = (("ofBuffer", "buffers"),)
RESULTS = {"uint64_t": ("number", None, "return toJS({});")}
MODES = ("Reference", "ReadOnly", "WriteOnly", "ReadWrite", "Append")
DATA = "string | Uint8Array | Uint8ClampedArray | ArrayBuffer"

PRELUDE = """// Lone surrogates have no UTF-8 form.
const encode = d => typeof d === "string" ? new Uint8Array(_ofxChoc_encode(d.replace(/[\\uD800-\\uDFFF]/gu, "\\uFFFD"))) :
    d instanceof ArrayBuffer ? new Uint8Array(d) :
    ArrayBuffer.isView(d) && d.BYTES_PER_ELEMENT === 1 ? d : null;
const take = (buffer, read) => {
    if (buffer < 0) return null;
    try { return read("buffer", buffer); } finally { _ofFile_releaseBuffer(buffer); }
};""".split("\n")

EXTRA_NATIVE = [line for target, count, body in (
    ("newBuffer", 1, ["auto buffer = std::make_shared<ofBuffer>();", "buffer->allocate(fromJS<size_t>(v[0]));",
                      "return toJS(buffers.add(std::move(buffer)));"]),
    ("releaseBuffer", 1, ["buffers.remove(fromJS<int>(v[0]));", "return {};"]),
    ("read", 1, ["auto buffer = std::make_shared<ofBuffer>();",
                 "return toJS(object(store, v[0]).read(*buffer) ? buffers.add(std::move(buffer)) : -1);"]),
    ("readLine", 1, ["std::string line;", "if (!object(store, v[0]).readLine(line)) return toJS(-1);",
                     "return toJS(buffers.add(std::make_shared<ofBuffer>(line.data(), line.size())));"]),
    ("write", 2, ["auto* buffer = buffers.get(fromJS<int>(v[1]));",
                  "return toJS(buffer && object(store, v[0]).write(*buffer));"]),
) for line in objects.register(f"_ofFile_{target}", count, body, ("store", "buffers"))]

EXTRA_JS = """    readToBuffer() {
        const bytes = take(_ofFile_read(this.#id), _ofxChoc_read);
        return bytes && new Uint8Array(bytes);
    }
    readString() { return take(_ofFile_read(this.#id), _ofxChoc_decode); }
    readLine() { return take(_ofFile_readLine(this.#id), _ofxChoc_decode); }
    writeFromBuffer(data) {
        const bytes = encode(data);
        if (!bytes) throw new TypeError("Invalid arguments for File.writeFromBuffer");
        const buffer = _ofFile_newBuffer(bytes.length);
        try {
            _ofxChoc_write("buffer", buffer, bytes.buffer, bytes.byteOffset, bytes.length);
            return _ofFile_write(this.#id, buffer);
        } finally { _ofFile_releaseBuffer(buffer); }
    }""".split("\n")

EXTRA_TYPES = f"""  /** Read the bytes from the current position to the end, or null if the file is not open for reading. */
  readToBuffer(): Uint8Array | null;
  /** Read UTF-8 text from the current position to the end, or null if the file is not open for reading. */
  readString(): string | null;
  /** Read a line without its line ending, or null at the end of the file. */
  readLine(): string | null;
  /** Write bytes or UTF-8 text at the current position. */
  writeFromBuffer(data: {DATA}): boolean;""".split("\n")

EPILOGUE = [f"Object.assign(File, {{ {', '.join(f'{k}: {i}' for i, k in enumerate(MODES))} }});",
            "globalThis._ofFile_wrap = wrap;",
            """of.bufferFromFile = (path, binary = true) => new File(path, File.ReadOnly, binary).readToBuffer();
of.stringFromFile = path => new File(path, File.ReadOnly).readString();
of.bufferToFile = (path, data, binary = true) => {
    // Check the data first, because opening the file empties it.
    const bytes = encode(data);
    if (!bytes) throw new TypeError("Invalid arguments for of.bufferToFile");
    const file = new File(path, File.WriteOnly, binary);
    try { return file.writeFromBuffer(bytes); } finally { file.close(); }
};"""]


def rename(f):
    for p in f["params"]:
        p["name"] = {"bRelativeToData": "relativeToData", "pathSrc": "from", "pathDst": "to"}.get(p["name"], p["name"].lstrip("_"))


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or f["js"] == "constructor" and "ofFile &" in sig:
        return "skip: C++ copy, comparison and conversion operations, use getAbsolutePath"
    if name.endswith("FS") or name == "getFileBuffer":
        return "skip: native path or stream object"
    if name in ("readToBuffer", "writeFromBuffer"):
        return "skip: written by hand for typed arrays and strings"
    rename(f)
    return "native method"


def argument(param, var, offset, enums):
    if param["type"].removeprefix("ofFile::") == "Mode":
        return Argument("0 | 1 | 2 | 3 | 4", f"[0, 1, 2, 3, 4].includes({var})", [var],
                        f"static_cast<ofFile::Mode>(fromJS<int>(v[{offset}]))")
    return None


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    cpp, lines = objects.render(module, model, enums)
    lines[-1:] = [*(f"  readonly {k}: {i};" for i, k in enumerate(MODES)), "}"]
    return cpp, lines
