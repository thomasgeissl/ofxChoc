"""Emit a JavaScript class backed by native objects in an ObjectStore.

The wrapper holds an ownership token, so the native object is released when
JavaScript drops the wrapper. Methods returning void return `this`. A module with
BASE emits a subclass, whose native object lives in the store of the base class.
BASE_KEY, BASE_OBJECT and BASE_TS name it if it is not a class of `of` derived from Node.
A module with PART_OF emits the class of a native member, whose wrapper keeps the
wrapper of its owner alive. STATIC names the native class of static functions.

A module with DIRECT gets C++ functions for the methods that need no JavaScript, see
"Direct functions" in the README. DIRECT maps the names of methods with other forms to
C++ lines that handle these, and `require()` contains the C++ versions of `check()`.
STORED names the C++ class in the store of the base class.
"""
from itertools import groupby

from converters import convert
from emitters.cpp import split_literals
from emitters.typescript import signature
from model import Argument, grouped

RESULTS = {"void": "this", "bool": "boolean", "T": "OfVec3", "const T &": "OfVec3",
           "const std::vector<T> &": "OfVec3[]", "ofRectangle": "OfRect",
           "std::string": "string", "float": "number", "int": "number", "size_t": "number", "ofPolyWindingMode": "number",
           "ofFloatColor": "OfColor", "const std::vector<ofPolyline> &": "OfPolyline[]",
           "const ofMesh &": "OfMesh"}
QUAT = "{ x: number; y: number; z: number; w: number }"
DIRECT_RESULTS = {"this", "boolean", "number", "OfVec2", "OfVec3", "OfColor", "OfVec2[]", "OfVec3[]", "OfColor[]", "number[]", "OfPrimitiveMode",
                  "OfRect", QUAT}
POINT = "{ x: number; y: number; z?: number }"


def argument(module, param, index, offset, enums):
    var = f"a[{index}]"
    base = param["type"].removeprefix("const ").removesuffix(" &")
    custom = module.argument(param, var, offset, enums) if hasattr(module, "argument") else None
    if custom:
        return custom
    if base in ("T", "glm::vec3"):
        cpp = "glm::vec3" if base == "glm::vec3" else module.VERTEX
        return Argument(POINT, f"point({var})", [f"{var}.x", f"{var}.y", f"{var}.z ?? 0"],
                        f"{cpp}({', '.join(f'fromJS<float>(v[{offset+i}])' for i in range(3))})", "Coordinates", value=f"{cpp}({{}})")
    if base == "std::vector<T>":
        return Argument(f"ReadonlyArray<{POINT}>", f"points({var})", [f"flat({var})"], f"points(v[{offset}])", "std::vector<Coordinates>",
                        value=f"copy<{module.VERTEX}>({{}})")
    if base == module.CPP:
        # Copy, because methods such as append() may not alias their receiver.
        return Argument(module.TS, f"{var} instanceof {module.NAME}", [f"{var}.#id"],
                        f"{module.CPP}(object(store, v[{offset}]))")
    arg = convert(param["type"], index, offset, enums, module.NAME)
    if base in ("ofColor", "ofFloatColor"):
        # Converting an out-of-range double to unsigned char is undefined in C++.
        arg.inputs = [f"Math.max(0, Math.min(255, {x}))" for x in arg.inputs]
        arg.local, arg.value = "Channels", "ofColor({})"
    if base == "int":
        arg.check = f"Number.isInteger({var}) && Math.abs({var}) <= 2147483647"
        arg.local = "Integer"
    if base == "ofRectangle":
        arg.local = "Area"
    return arg


def native_return(module, result, expr, custom=None):
    if custom:
        return custom[2].format(expr).split("\n")
    if result == "this":
        return [f"{expr};", "return {};"]
    if result == module.TS:
        return [f"return toJS(store.add(std::make_shared<{module.CPP}>({expr})));"]
    if result == "OfVec3":
        return [f"const auto p = {expr};", "return pointValue(p);"]
    if result == "OfVec3[]":
        return [f"const auto& p = {expr};",
                "return choc::value::createArray(uint32_t(p.size() * 3),",
                "    [&](uint32_t i) { return double(p[i / 3][i % 3]); });"]
    if result == "OfRect":
        return [f"const auto r = {expr};",
                'return choc::value::createObject("", "x", r.x, "y", r.y, "width", r.width, "height", r.height);']
    if result == "OfColor":
        return [f"const ofColor c = {expr};",
                'return choc::value::createObject("", "r", int(c.r), "g", int(c.g), "b", int(c.b), "a", int(c.a));']
    if result == "OfPolyline[]":
        return [f"const auto& outlines = {expr};",
                "return choc::value::createArray(uint32_t(outlines.size()), [&](uint32_t i) {",
                "    auto copy = std::make_shared<ofPolyline>(outlines[i]);",
                "    copy->flagHasChanged();", "    return polylines.add(std::move(copy));", "});"]
    if result == "OfMesh":
        return [f"return toJS(meshes.add(std::make_shared<ofMesh>({expr})));"]
    return [f"return toJS({expr});"]


def stores(module):
    return ("store", *(name for _, name in getattr(module, "STORES", ())))


def register(target, count, body, names=("store",)):
    code = "\n".join(body)
    capture = ", ".join("&" + name for name in names
                        if any(name + end in code for end in (".", ",", " }")))
    return [f'    ctx.registerFunction("{target}", [{capture}](choc::javascript::ArgumentList v) -> choc::value::Value {{',
            f"        if (v.size() != {count}) return {{}};", *("        " + line for line in body), "    });"]


def method(module, f, ordinal, native, js, types, enums):
    constructor = f["js"] == "constructor"
    names = stores(module)
    params = [p for p in f["params"] if not p["type"].endswith("*")]
    f = {**f, "params": params}
    args = []
    offset = 0 if f["static"] or constructor else 1
    for i, p in enumerate(params):
        arg = argument(module, p, i, offset, enums)
        extra = module.check(f, p, f"a[{i}]")
        if extra:
            arg.check += f" && {extra}"
        args.append(arg)
        offset += len(arg.inputs)
    custom = None
    if constructor or f["result"].startswith(module.CLASS) and f["result"] not in getattr(module, "RESULTS", {}):
        result = module.TS
    else:
        custom = getattr(module, "RESULTS", {}).get(f["result"])
        result = custom[0] if custom else RESULTS[f["result"]]
    if constructor:
        types.append(f"  new({', '.join(p['name'] + ('?' if p['optional'] else '') + ': ' + a.ts for p, a in zip(params, args))}): {result};")
    else:
        types.extend(signature(f, args, result))

    required = sum(not p["optional"] for p in params)
    for count in range(required, len(args)+1):
        chosen = args[:count]
        inputs = [x for arg in chosen for x in arg.inputs]
        if not f["static"] and not constructor:
            inputs.insert(0, "this.#id")
        target = f"_of{module.NAME}_{f['js']}_{ordinal}_{count}"
        values = ", ".join(a.cpp for a in chosen)
        if constructor:
            values = ", ".join([*([values] if values else []), *(p["default"] for p in params[count:] if "default" in p)])
            body = [f"return toJS(store.add(std::make_shared<{module.CPP}>({values})));"]
        elif f["static"]:
            body = native_return(module, result, f"{getattr(module, 'STATIC', module.CPP)}::{f['name']}({values})", custom)
        else:
            expr = f"o[{values}]" if f["name"] == "operator[]" else f"o.{f['name']}({values})"
            if hasattr(module, "expression"):
                expr = module.expression(f, values) or expr
            body = ["auto& o = object(store, v[0]);", *module.before(f), *native_return(module, result, expr, custom)]
            replacement = module.replace(f, values) if hasattr(module, "replace") else None
            if replacement:
                body[1:] = replacement
            elif module.after(f):
                body[-1:-1] = module.after(f)
        native.extend(register(target, len(inputs), body, names))
        call = f"{target}({', '.join(inputs)})"
        condition = " && ".join([f"a.length === {count}", *(a.check for a in chosen)])
        if constructor:
            js.append(f"        if ({condition}) return {call};")
        elif result == "this":
            js.append(f"        if ({condition}) {{ {call}; return this; }}")
        else:
            wrap = custom[1] if custom else {"OfVec3": "asVec3", "OfVec3[]": "asPoints", "OfRect": "asRect",
                    "OfColor": "asColor", "OfPolyline[]": "asPolylines", "OfMesh": "asMesh", module.TS: "wrap"}.get(result)
            js.append(f"        if ({condition}) return {f'{wrap}({call})' if wrap else call};")


def native_type(module):
    stored = getattr(module, "STORED", None)
    return f"{module.CPP}, {stored}" if stored else module.CPP


def direct(module, js_name, overloads, enums, types):
    """Returns a C++ function that checks its arguments itself, or None if the method needs JavaScript."""
    prepare, replace, expression = (getattr(module, name, lambda *_: None) for name in ("prepare", "replace", "expression"))
    lines = module.DIRECT.get(js_name, None if prepare(js_name) else [])
    if lines is None or any(f["static"] for f in overloads):
        return None
    trim = any(p["optional"] for f in overloads for p in f["params"])
    overloads = [{**f, "params": [p for p in f["params"] if not p["type"].endswith("*")]} for f in overloads]
    converted = []
    for f in overloads:
        custom = getattr(module, "RESULTS", {}).get(f["result"])
        result = custom[0] if custom else module.TS if f["result"].startswith(module.CLASS) else RESULTS[f["result"]]
        args = [argument(module, p, i, 0, enums) for i, p in enumerate(f["params"])]
        if (result not in DIRECT_RESULTS or not all(arg.local for arg in args) or replace(f, "")
                or any("return" in line for line in module.before(f))):
            return None
        converted.append((f, args, result))
    code = [f"inline js::JSValue {js_name}_(const Object<{native_type(module)}>& self, Arguments& a) {{", *("    " + line for line in lines)]
    if trim:
        code.append("    a.trim();")
    for f, args, result in converted:
        before = module.before(f)
        types.extend(signature(f, args, result))
        for count in range(sum(not p["optional"] for p in f["params"]), len(args) + 1):
            chosen = args[:count]
            required = []
            for i, p in enumerate(f["params"][:count]):
                if module.check(f, p, f"a[{i}]"):
                    required.append(module.require(f, p, i))
            values = ", ".join(arg.value.format(f"v{i}") for i, arg in enumerate(chosen))
            call = expression(f, values) or f"o.{f['name']}({values})"
            after = module.after(f)
            if result == "this":
                body = [*before, f"{call};", *after, "return a.undefined();"]
            else:
                body = [*before, f"return a.result({call});"]
            code.append(f"    if (a.size == {count}) {{")
            for local, group in groupby(enumerate(chosen), lambda item: item[1].local):
                code.append(f"        {local} {', '.join(f'v{i}' for i, _ in group)};")
            reads = " && ".join(f"a.read({i}, v{i}" + (f", {{ {arg.choices} }}" if arg.choices else "") + ")" for i, arg in enumerate(chosen))
            indent = " " * (12 if reads else 8)
            if reads:
                code.append(f"        if ({reads}) {{")
            code.append(f"{indent}auto& o = self.get();")
            if required:
                code.append(f"{indent}if ({' && '.join(required)}) {{")
                code.extend(f"{indent}    {line}" for line in body)
                code.append(f"{indent}}}")
            else:
                code.extend(indent + line for line in body)
            if reads:
                code.append("        }")
            code.append("    }")
    return code + [f'    return a.invalid("{module.NAME}.{js_name}");', "}"]


def render(module, model, enums):
    name, cpp = module.NAME, module.CPP
    store = getattr(module, "STORE", f"ObjectStore<{cpp}>")
    clone = getattr(module, "CLONE", True)
    base = getattr(module, "BASE", None)
    owner = getattr(module, "PART_OF", None)
    names = stores(module)
    fast, methods = hasattr(module, "DIRECT"), []
    parameters = "".join(f", ObjectStore<{t}>& {n}" for t, n in getattr(module, "STORES", ()))
    found = "store.get(int(numVal(id, -1)))"
    if base or owner:
        found = f"dynamic_cast<{cpp}*>({found})"
    native = ['// Generated by tools/bindings/generate.py. Do not edit.', '#pragma once',
              '#include "ofMain.h"', '#include "helpers.h"', '#include "registry.h"',
              *(['#include "directCalls.h"'] if fast else []),
              *(f'#include "{path}"' for path in getattr(module, "INCLUDES", ())), '#include <stdexcept>', '',
              f'namespace ofxChocGenerated::{name.lower()} {{',
              f'inline {cpp}& object({store}& store, const choc::value::Value* id) {{',
              f'    if (auto* o = {found}) return *o;',
              f'    throw std::runtime_error("{name} was destroyed");', '}',
              f'inline choc::value::Value pointValue(const {module.VERTEX}& p) {{',
              '    return choc::value::createObject("", "x", p.x, "y", p.y, "z", p.z);', '}',
              f'inline std::vector<{module.VERTEX}> points(const choc::value::Value* v) {{',
              '    if (!v || !v->isArray() || v->size() % 3) throw std::invalid_argument("Expected x, y, z triples");',
              f'    std::vector<{module.VERTEX}> result(v->size() / 3);',
              '    for (uint32_t i = 0; i < v->size(); ++i)',
              '        result[i / 3][i % 3] = (*v)[i].getWithDefault<float>(0);',
              '    return result;', '}', *getattr(module, "HELPERS", ())]
    start = len(native)
    native.append(f'inline void bind(choc::javascript::Context& ctx, {"ofxChocDirect::Engine& engine, " if fast else ""}{store}& store{parameters}) {{')
    if fast:
        native.append(f'    const ofxChocDirect::Class<{native_type(module)}> type(engine, "{name}"{"" if base else ", store"});')
    kind = name.lower()
    if not base and not owner:
        native.extend(register(f"_of{name}_destroy", 1, ["store.remove(int(numVal(v[0], -1)));", "return {};"], names))
    if clone:
        native.extend(register(f"_of{name}_clone", 1, ["auto copy = object(store, v[0]);", *native_return(module, module.TS, "std::move(copy)")], names))
    native.extend(module.EXTRA_NATIVE)
    tag = kind
    prelude = "".join("\n" + line for line in getattr(module, "PRELUDE", ()))
    js = [f"""    ctx.run(R"{tag}({getattr(module, "TARGET", f"var {name}")} = (() => {{
const key = {getattr(module, "BASE_KEY", "_ofNode_key") if base else "Symbol()"};{prelude}
const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.z === undefined || Number.isFinite(p.z));
const points = p => Array.isArray(p) && Array.from(p).every(point);
const flat = p => p.flatMap(q => [q.x, q.y, q.z ?? 0]);
const rect = r => point(r) && Number.isFinite(r.width) && Number.isFinite(r.height);
const asVec3 = p => new of.Vec3(p.x, p.y, p.z);
const asRect = r => new of.Rect(r.x, r.y, r.width, r.height);
const asPoints = p => {{
    const result = [];
    for (let i = 0; i < p.length; i += 3) result.push(new of.Vec3(p[i], p[i+1], p[i+2]));
    return result;
}};
const asColor = c => new of.Color(c.r, c.g, c.b, c.a);
const color = c => c && [c.r, c.g, c.b, c.a ?? 255].every(Number.isFinite);
const wrap = id => new {name}(key, id);
const create = a => {{
    while (a.length && a[a.length-1] === undefined) a.pop();"""]
    js = js[0].split("\n")
    instance = [f"interface {module.TS} {f'extends {getattr(module, "BASE_TS", f"Of{base}")} ' if base else ''}{{"]
    static = [f"interface {module.TS}Constructor {{"]
    groups = grouped(model)
    for i, f in enumerate(groups.pop("constructor", [])):
        method(module, f, i, native, js, static, enums)
    js.extend(getattr(module, "CREATE", ()))
    js.extend([f'    throw new TypeError("Use the {name} of a {owner}");', '};', f'class {name} {{',
               '    #id;', '    #owner;', '    constructor(...a) {', '        if (a[0] !== key) create(a);',
               '        this.#owner = a[1];', f'        this.#id = _of{owner}_id(a[1]);', '    }']
              if owner else
              # The base class is native and owns the native object.
              [f'    throw new TypeError("Invalid arguments for {name}");', '};', f'class {name} extends _of{name}_Object {{',
               '    #id;', '    constructor(...a) {', '        const id = a[0] === key ? a[1] : create(a);',
               '        super(id);', '        this.#id = id;',
               *("        " + line for line in getattr(module, "CONSTRUCTOR", ())), '    }',
               *("    " + line for line in getattr(module, "PRIVATE", ()))]
              if fast and not base else
              [f'    throw new TypeError("Invalid arguments for {name}");', '};', f'class {name} {{',
               '    #id;', '    #owner;', '    constructor(...a) {',
               '        this.#id = a[0] === key ? a[1] : create(a);',
               f'        this.#owner = _ofxChoc_own("{kind}", this.#id);',
               *("        " + line for line in getattr(module, "CONSTRUCTOR", ())), '    }',
               *("    " + line for line in getattr(module, "PRIVATE", ()))]
              if not base else
              # The base class owns the native object.
              [f'    throw new TypeError("Invalid arguments for {name}");', '};', f'class {name} extends {getattr(module, "BASE_OBJECT", f"of.{base}")} {{',
               '    #id;', '    constructor(...a) {', '        const id = a[0] === key ? a[1] : create(a);',
               '        super(key, id, a[2]);', '        this.#id = id;', '    }'])
    for js_name, overloads in groups.items():
        code = direct(module, js_name, overloads, enums, instance) if fast else None
        if code:
            methods.append((js_name, code))
            continue
        js.append("    " + ("static " if overloads[0]["static"] else "") + js_name + "(...a) {")
        if any(p["optional"] for f in overloads for p in f["params"]):
            js.append("        while (a.length && a[a.length-1] === undefined) a.pop();")
        for i, f in enumerate(overloads):
            if i == 0 and hasattr(module, "prepare"):
                js.extend("        " + line for line in module.prepare(js_name))
            method(module, f, i, native, js, static if f["static"] else instance, enums)
        js.extend([f'        throw new TypeError("Invalid arguments for {name}.{js_name}");', '    }'])
    js.extend([*([f'    clone() {{ return wrap(_of{name}_clone(this.#id)); }}'] if clone else []),
               *([] if base or owner else [f'    destroy() {{ _of{name}_destroy(this.#id); }}']),
               *module.EXTRA_JS, '}', *getattr(module, "EPILOGUE", ()), f'return {name};', '})())' + tag + '");'])
    js.extend(f'    type.add<direct::{method}_>("{method}");' for method, _ in methods)
    js.extend(f'    type.add<{function}>("{method}");' for method, function in getattr(module, "EXTRA_DIRECT", {}).items())
    js.extend(['}', '}'])
    if fast:
        native[start:start] = ['namespace direct {', 'using namespace ofxChocDirect;',
                               'template <typename T, typename Item>',
                               'std::vector<T> copy(const std::vector<Item>& items) { return { items.begin(), items.end() }; }',
                               *(line for _, code in methods for line in code), *getattr(module, "DIRECT_NATIVE", ()), '}']
    instance.extend([*([f"  clone(): {module.TS};"] if clone else []),
                     *([] if base or owner else ["  /** Release the native object now instead of when it becomes unreachable. */",
                                        "  destroy(): void;"]), *module.EXTRA_TYPES, "}"])
    static.append("}")
    return "\n".join(native + split_literals(js, tag)) + "\n", instance + static
