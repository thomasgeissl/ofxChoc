"""Object adapter for ofParameter. The type of the value is chosen at runtime."""
from emitters import objects
from model import Argument

NAME = "Parameter"
CPP = "ofxChocParameters::Parameter"
TS = "OfParameter"
HEADER = "types/ofParameter.h"
CLASS = "ofParameter"
INHERITED = ("ofAbstractParameter",)
TARGET = "of.Parameter"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies refer to the same value.
INCLUDES = ("parameterAccess.h",)
STORES = (("ofxChocParameters::Group", "groups"),)
NAMES = ("string[]", None, "return ofxChocParameters::strings({});")
RESULTS = {
    "ParameterType": ("T", "unpack[this.#kind]", "return {};"),
    "std::vector<std::string>": NAMES,
    "const ofParameterGroup": ("OfParameterGroup | null", "asGroup", """auto group = {};
return toJS(group ? groups.add(std::move(group)) : -1);"""),
}

PRELUDE = """const point2 = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const byte = v => Math.max(0, Math.min(255, Math.round(v)));
const isValue = {
    void: () => false,
    float: v => Number.isFinite(v),
    int: v => Number.isInteger(v) && Math.abs(v) <= 2147483647,
    bool: v => typeof v === "boolean",
    // CHOC cuts strings at NUL characters.
    string: v => typeof v === "string" && !v.includes("\\0"),
    vec2: point2,
    vec3: p => point2(p) && (p.z === undefined || Number.isFinite(p.z)),
    color: c => color(c),
    rect: r => rect(r),
};
const pack = {
    vec2: p => [p.x, p.y],
    vec3: p => [p.x, p.y, p.z ?? 0],
    color: c => [byte(c.r), byte(c.g), byte(c.b), byte(c.a ?? 255)],
    rect: r => [r.x, r.y, r.width, r.height],
};
for (const kind of ["void", "float", "int", "bool", "string"]) pack[kind] = v => v;
const make = {
    vec2: n => new of.Vec2(...n),
    vec3: n => new of.Vec3(...n),
    color: n => new of.Color(...n),
    rect: n => new of.Rect(...n),
};
const unpack = { ...make };
for (const kind of ["void", "float", "int", "bool", "string"]) unpack[kind] = v => v;
const kindOf = v => {
    if (v === undefined) return "void";
    if (typeof v === "number") return "float";
    if (typeof v === "boolean") return "bool";
    if (typeof v === "string") return "string";
    return color(v) ? "color" : rect(v) ? "rect" : v && v.z !== undefined ? "vec3" : "vec2";
};
const isName = v => typeof v === "string" && !v.includes("\\0");
const define = (kind, a) => {
    const values = a.slice(1);
    if (!isName(a[0]) || ![0, 1, 3].includes(values.length) || !values.every(v => isValue[kind](v)))
        throw new TypeError("Invalid arguments for Parameter");
    return _ofParameter_create(kind, a[0], ...values.map(pack[kind]));
};
const asGroup = id => id < 0 ? null : _ofParameterGroup_wrap(id);
// The shortest text for a 32-bit number.
const short = v => {
    for (let digits = 6; digits < 9; ++digits)
        if (Math.fround(v.toPrecision(digits)) === v) return Number(v.toPrecision(digits));
    return v;
};
const listeners = new Map();
globalThis._ofParameter_listener = {
    add(target, isGroup, id, call) {
        listeners.set(_ofParameter_listen(isGroup, id), { target, call });
    },
    remove(isGroup, id, call) {
        for (const listener of _ofParameter_listeners(isGroup, id)) {
            if (listeners.get(listener)?.call !== call) continue;
            _ofParameter_unlisten(listener);
            listeners.delete(listener);
        }
    },
};
globalThis._ofParameter_notify = (listener, changed) => {
    const { target, call } = listeners.get(listener);
    if (changed < 0) call(target.get(), target);
    else call(wrap(changed), target);
};""".split("\n")

CREATE = ["    return define(kindOf(a[1]), a);"]
PRIVATE = ["#kind;"]
CONSTRUCTOR = ["this.#kind = _ofParameter_valueType_0_0(this.#id);"]

EXTRA_NATIVE = [line for target, count, body in (
    ("trigger", 1, ["object(store, v[0]).trigger();", "return {};"]),
) for line in objects.register(f"_ofParameter_{target}", count, body)] + """    ctx.registerFunction("_ofParameter_create", [&store](choc::javascript::ArgumentList v) -> choc::value::Value {
        const choc::value::Value none;
        const bool limits = v.size() == 5;
        return toJS(store.add(std::make_shared<ofxChocParameters::Parameter>(ofxChocParameters::create(
            fromJS<std::string>(v[0]), fromJS<std::string>(v[1]), v[2] ? *v[2] : none, limits ? v[3] : nullptr, limits ? v[4] : nullptr))));
    });""".split("\n")

EXTRA_JS = """    static idOf(parameter) { return parameter.#id; }
    static int(...a) {
        while (a.length && a[a.length-1] === undefined) a.pop();
        if (a.length === 1) a.push(0);
        return wrap(define("int", a));
    }
    valueOf() { return this.get(); }
    trigger() {
        _ofParameter_trigger(this.#id);
        return this;
    }
    toString() {
        const kind = this.#kind, value = this.get();
        if (kind === "void") return "";
        if (kind === "bool") return value ? "1" : "0";
        return make[kind] ? pack[kind](value).map(short).join(", ") : String(value);
    }
    fromString(text) {
        const kind = this.#kind;
        if (typeof text !== "string") throw new TypeError("Invalid arguments for Parameter.fromString");
        const numbers = text.split(",").map(n => n.trim() === "" ? NaN : Number(n));
        const value = kind === "string" ? text : kind === "bool" ? { 1: true, true: true, 0: false, false: false }[text.trim()] :
            !make[kind] ? numbers.length === 1 ? numbers[0] : undefined :
            numbers.every(Number.isFinite) && numbers.length === pack[kind](make[kind]([0, 0, 0, 0])).length ? make[kind](numbers) : undefined;
        if (!isValue[kind](value)) throw new TypeError(`Cannot read "${text}" as ${kind}`);
        return this.set(value);
    }
    addListener(listener) {
        if (typeof listener !== "function") throw new TypeError("Invalid arguments for Parameter.addListener");
        _ofParameter_listener.add(this, false, this.#id, listener);
        return this;
    }
    removeListener(listener) {
        _ofParameter_listener.remove(false, this.#id, listener);
        return this;
    }""".split("\n")

EXTRA_TYPES = """  /** The value, so that `radius * 2` works. */
  valueOf(): T;
  /** Call the listeners of a parameter without a value. */
  trigger(): this;
  toString(): string;
  /** Set the value from the text of toString(). */
  fromString(text: string): this;
  /** Call a function after every change, also by a user interface. It keeps the parameter alive. */
  addListener(listener: (value: T, parameter: OfParameter<T>) => void): this;
  removeListener(listener: (value: T, parameter: OfParameter<T>) => void): this;""".split("\n")

EPILOGUE = ["globalThis._ofParameter_wrap = wrap;", "globalThis._ofParameter_id = Parameter.idOf;", "delete Parameter.idOf;"]

COLOR = "{ r: number; g: number; b: number; a?: number }"
RECT = "{ x: number; y: number; width: number; height: number }"
STATIC_TYPES = f"""  /** A parameter without a value, such as a button. */
  new(name: string): OfParameter<void>;
  new(name: string, value: number, min?: number, max?: number): OfParameter<number>;
  new(name: string, value: boolean): OfParameter<boolean>;
  new(name: string, value: string): OfParameter<string>;
  new(name: string, value: {COLOR}, min?: {COLOR}, max?: {COLOR}): OfParameter<OfColor>;
  new(name: string, value: {RECT}, min?: {RECT}, max?: {RECT}): OfParameter<OfRect>;
  new(name: string, value: {{ x: number; y: number; z: number }}, min?: {{ x: number; y: number; z: number }}, max?: {{ x: number; y: number; z: number }}): OfParameter<OfVec3>;
  new(name: string, value: {{ x: number; y: number }}, min?: {{ x: number; y: number }}, max?: {{ x: number; y: number }}): OfParameter<OfVec2>;
  /** A parameter for whole numbers. */
  int(name: string, value?: number, min?: number, max?: number): OfParameter<number>;""".split("\n")

SKIPPED = {
    "newListener": "C++ template, use addListener",
    "addListener": "written by hand for functions",
    "removeListener": "written by hand for functions",
    "toString": "written by hand, the native text of rectangles cannot be read again",
    "fromString": "written by hand, the native function reads invalid text as 0",
    "init_opt_out": "C++ compile setting",
    "didNotify": "polling, use addListener",
    "makeReferenceTo": "groups and listeners would keep the old value",
    "newReference": "all JavaScript objects are references",
    "setParent": "internal, use ParameterGroup.add",
    "getInternalObject": "raw pointer, use isReferenceTo",
    "type": "compiler dependent name, use valueType",
    "Value": "private class",
}


def policy(f):
    name = f["name"]
    if f["deprecated"]:
        return "skip: deprecated"
    if f["js"] == "constructor":
        return "skip: written by hand, the value defines the type"
    if name.startswith("operator"):
        return "skip: C++ operator, use get and set"
    if name.startswith("cast") or name == "isOfType":
        return "skip: C++ cast, use valueType"
    if name in SKIPPED:
        return "skip: " + SKIPPED[name]
    f["result"] = {"const ParameterType &": "ParameterType", "ofParameter<ParameterType> &": "void"}.get(f["result"], f["result"])
    for p in f["params"]:
        p["name"] = {"v": "value"}.get(p["name"], p["name"])
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base == "ParameterType":
        return Argument("OfParameterInput<T>", f"isValue[this.#kind]({var})", [f"pack[this.#kind]({var})"], f"*v[{offset}]")
    if base == "std::string":
        return Argument("string", f"isName({var})", [var], f"fromJS<std::string>(v[{offset}])")
    if base == "ofAbstractParameter":
        return Argument("OfParameter<any>", f"{var} instanceof Parameter", [f"{var}.#id"], f"object(store, v[{offset}])")
    return None


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    cpp, lines = objects.render(module, model, enums)
    lines[lines.index("interface OfParameter {")] = "interface OfParameter<T = any> {"
    lines[-1:] = [*STATIC_TYPES, "}"]
    return cpp, [f"/** What scripts may pass to set a value of type T. */",
                 f"type OfParameterInput<T> = T extends OfColor ? {COLOR} : T extends OfRect ? {RECT} :",
                 "  T extends OfVec3 ? { x: number; y: number; z?: number } : T extends OfVec2 ? { x: number; y: number } : T;", *lines]
