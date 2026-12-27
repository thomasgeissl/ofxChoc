"""Native object adapter for ofSerial."""
from emitters import objects
from model import Argument

NAME = "Serial"
CPP = "ofxChocSerial::Port"
TS = "OfSerial"
HEADER = "communication/ofSerial.h"
CLASS = "ofSerial"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies would close the same connection twice.
INCLUDES = ("serialAccess.h",)
RESULTS = {"std::vector<ofSerialDeviceInfo>": ("OfSerialDevice[]", None, "return ofxChocSerial::devices({});")}
PRELUDE = ["const isSize = v => Number.isInteger(v) && v >= 0 && v <= 2147483647;",
           "const isByte = v => Number.isInteger(v) && v >= 0 && v <= 255;",
           'const decode = points => points.map(p => String.fromCodePoint(p)).join("");',
           "const encode = text => Array.from(text).flatMap(c => {",
           "    let p = c.codePointAt(0);",
           "    if (p >= 0xD800 && p < 0xE000) p = 0xFFFD;",
           "    return p < 0x80 ? [p] : p < 0x800 ? [0xC0 | p >> 6, 0x80 | p & 63] :",
           "        p < 0x10000 ? [0xE0 | p >> 12, 0x80 | p >> 6 & 63, 0x80 | p & 63] :",
           "        [0xF0 | p >> 18, 0x80 | p >> 12 & 63, 0x80 | p >> 6 & 63, 0x80 | p & 63];",
           "});"]

EXTRA_NATIVE = [
    *objects.register("_ofSerial_readBytes", 2, ["return ofxChocSerial::bytes(object(store, v[0]).read(size_t(numVal(v[1]))));"]),
    *objects.register("_ofSerial_readString", 2, ["return ofxChocSerial::text(object(store, v[0]).read(size_t(numVal(v[1]))));"]),
    *objects.register("_ofSerial_readLine", 1, ["std::string line;",
        "return object(store, v[0]).readLine(line) ? ofxChocSerial::text(line) : toJS(false);"]),
    *objects.register("_ofSerial_write", 2, ["return ofxChocSerial::write(object(store, v[0]), *v[1]);"])]

EXTRA_JS = """    listDevices() { return this.getDeviceList(); }
    readBytes(length = 2147483647) {
        if (!isSize(length)) throw new TypeError("Invalid arguments for Serial.readBytes");
        return Uint8Array.from(_ofSerial_readBytes(this.#id, length));
    }
    readString(length = 256) {
        if (!isSize(length)) throw new TypeError("Invalid arguments for Serial.readString");
        return decode(_ofSerial_readString(this.#id, length));
    }
    readLine() {
        const line = _ofSerial_readLine(this.#id);
        return line === false ? null : decode(line);
    }
    writeBytes(data) {
        const bytes = data instanceof Uint8Array || data instanceof Uint8ClampedArray || Array.isArray(data) ? Array.from(data) : null;
        if (!bytes || !bytes.every(isByte)) throw new TypeError("Invalid arguments for Serial.writeBytes");
        return _ofSerial_write(this.#id, bytes);
    }
    writeString(text) {
        if (typeof text !== "string") throw new TypeError("Invalid arguments for Serial.writeString");
        _ofSerial_write(this.#id, encode(text));
        return this;
    }""".split("\n")

EXTRA_TYPES = """  /** The default baud rate is 9600. */
  setup(port: string | number): boolean;
  /** Same as getDeviceList(). */
  listDevices(): OfSerialDevice[];
  /** Read the available bytes, up to length. Empty if there are none. */
  readBytes(length?: number): Uint8Array;
  /** Read the available bytes as UTF-8, up to length. The default is 256. */
  readString(length?: number): string;
  /** Read a line without its line ending, or null if no complete line has arrived. */
  readLine(): string | null;
  /** Returns the number of written bytes or of.SERIAL_ERROR. */
  writeBytes(data: Uint8Array | Uint8ClampedArray | readonly number[]): number;
  /** Write text as UTF-8. */
  writeString(text: string): this;""".split("\n")

EPILOGUE = ["Object.assign(of, { SERIAL_NO_DATA: -2, SERIAL_ERROR: -1 });"]


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if f["name"] in ("readBytes", "writeBytes"):
        return "skip: written by hand for typed arrays"
    if f["name"] == "listDevices":
        return "skip: returns getDeviceList()"
    if f["name"] == "writeByte" and "unsigned" not in f["signature"]:
        return "skip: same as unsigned char"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == "std::string":
        return Argument("string", f'typeof {var} === "string"', [var], f"fromJS<std::string>({slot})")
    if base == "int":
        return Argument("number", f"isSize({var})", [var], f"fromJS<int>({slot})")
    if base == "unsigned char":
        return Argument("number", f"isByte({var})", [var], f"static_cast<unsigned char>(fromJS<int>({slot}))")
    return None


def prepare(name):
    return ["if (a.length === 1) a = [a[0], 9600];"] if name == "setup" else []


def check(f, param, var):
    return f"{var} > 0" if param["name"] == "baudrate" else ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    return objects.render(module, model, enums)
