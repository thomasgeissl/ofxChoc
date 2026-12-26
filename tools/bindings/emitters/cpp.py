from itertools import groupby

from converters import convert
from emitters.typescript import signature
from model import grouped


def result_type(f):
    if f["policy"] == "string edit":
        return "string"
    if f["name"] == "ofLineSegmentIntersection":
        return "OfVec2 | null"
    if f["name"] == "ofIsFloatEqual":
        return "boolean"
    return {"std::string": "string", "std::vector<std::string>": "string[]",
            "std::optional<std::string>": "string | null", "ofTime": "{ seconds: number; nanoseconds: number }",
            "glm::vec2": "OfVec2", "glm::vec3": "OfVec3", "glm::mat4": "number[]", "void": "void", "bool": "boolean", "vectype": "OfVec2",
            "ofRectangle": "OfRect", "ofFloatColor": "OfColor"}.get(f["result"], "number")


def native_body(f, values, result, enums):
    name = f["name"]
    expr = f"{name}({values})"
    if name == "ofToString" and len(f["params"]) == 3:
        yield "const double n = numVal(v[0]);"
        yield "if (n >= -9007199254740991.0 && n <= 9007199254740991.0 && n == std::trunc(n))"
        yield "    return toJS(ofToString(static_cast<int64_t>(n), fromJS<int>(v[1]), fromJS<char>(v[2])));"
    if name == "ofToBinary" and "const T &" in f["signature"]:
        # The OF template reads 64 bits even for 32-bit inputs.
        yield f"return toJS(std::bitset<32>({values}).to_string());"
        return
    if name in ("ofToInt", "ofToInt64", "ofToFloat", "ofToDouble"):
        yield r'if (v[0]->getString().find_first_not_of(" \t\n\r\f\v") == std::string_view::npos) return toJS(0);'
    if name == "ofJoinString":
        yield "if (!v[0]->isArray()) return {};"
        yield "std::vector<std::string> strings;"
        yield "for (uint32_t i = 0; i < v[0]->size(); ++i)"
        yield "    strings.emplace_back((*v[0])[i].getString());"
    if name in ("ofStringReplace", "ofStringTimesInString"):
        yield "if (v[1]->getString().empty()) return {};"
    if f["policy"] == "string edit":
        yield "auto text = fromJS<std::string>(v[0]);"
        yield f"{name}(text, {values.partition(', ')[2]});"
        yield "return toJS(text);"
        return
    if name == "ofGetCurrentTime":
        yield "const auto t = ofGetCurrentTime();"
        yield 'return choc::value::createObject("", "seconds", double(t.seconds), "nanoseconds", double(t.nanoseconds));'
        return
    if result == "string[]":
        yield f"return choc::value::createArray({expr});"
        return
    if result == "string | null":
        yield f"auto value = {expr};"
        yield "return value ? toJS(*value) : choc::value::Value{};"
        return
    if name == "ofNextPow2":
        yield "if (!(numVal(v[0]) >= 0 && numVal(v[0]) <= 1073741824)) return {};"
    if name == "ofSetRandomSeed":
        yield "if (!(numVal(v[0]) >= 0 && numVal(v[0]) <= 4294967295.0)) return {};"
    if f["policy"] == "point array":
        dim = 3 if "vec3" in f["signature"] else 2
        yield f"if (!v[0]->isArray() || v[0]->size() % {dim}) return {{}};"
        yield f"std::vector<glm::vec{dim}> points(v[0]->size() / {dim});"
        yield "for (size_t i = 0; i < points.size(); ++i)"
        yield f"    for (int j = 0; j < {dim}; ++j)"
        yield f"        points[i][j] = (*v[0])[uint32_t(i * {dim} + j)].getWithDefault<float>(0);"
    if result == "number[]":
        yield f"const auto m = {expr};"
        yield "return choc::value::createArray(16, [&](int i) { return m[i / 4][i % 4]; });"
    elif result == "OfVec3":
        yield f"auto p = {expr};"
        yield 'return choc::value::createObject("", "x", p.x, "y", p.y, "z", p.z);'
    elif result.startswith("OfVec2"):
        if name == "ofLineSegmentIntersection":
            yield "ofVec2f p;"
            yield f"if (!{name}({values}, p)) return {{}};"
        else:
            yield f"auto p = {expr};"
        yield 'return choc::value::createObject("", "x", p.x, "y", p.y);'
    elif result == "OfRect":
        yield f"auto r = {expr};"
        yield 'return choc::value::createObject("", "x", r.x, "y", r.y, "width", r.width, "height", r.height);'
    elif result == "OfColor":
        yield f"ofColor c = {expr};"
        yield 'return choc::value::createObject("", "r", int(c.r), "g", int(c.g), "b", int(c.b), "a", int(c.a));'
    elif result == "void":
        yield expr + ";"
        yield "return {};"
    elif f["result"] in enums:
        yield f"return toJS(static_cast<int>({expr}));"
    else:
        yield f"return toJS({expr});"


def emit(module, f, ordinal, enums, native, js, types):
    params = f["params"]
    method = f["js"]
    if f["name"] == "ofLineSegmentIntersection":
        params = params[:-1]
    if f["policy"] == "noise vector":
        if "vec2" in f["signature"]:
            types.append(f"  {method}(p: {{ x: number; y: number; z?: number; w?: number }}): number;")
        return
    args = []
    offset = 0
    for i, p in enumerate(params):
        arg = convert(p["type"], i, offset, enums, module.NAME)
        if f["name"] in ("ofToHex", "ofToBinary") and p["type"] == "const T &":
            arg.check = "Number.isInteger(a[0]) && a[0] >= -2147483648 && a[0] <= 4294967295"
            arg.cpp = "static_cast<uint32_t>(fromJS<int64_t>(v[0]))"
        args.append(arg)
        offset += len(arg.inputs)
    result = result_type(f)
    types.extend(signature(f, args, result))
    required = sum(not p["optional"] for p in params)
    for count in range(required, len(params)+1):
        chosen = args[:count]
        inputs = [item for arg in chosen for item in arg.inputs]
        target = f"_of{module.NAME}_{method}_{count}"
        if module.NAME != "Math":
            target += f"_{ordinal}"
        condition = " && ".join([f"a.length === {count}", *(arg.check for arg in chosen)])
        call = f"{target}({', '.join(inputs)})"
        wrapper = {"OfVec3": "asVec3", "OfRect": "asRect", "OfColor": "asColor", "OfVec2": "asVec", "OfVec2 | null": "asVec"}.get(result)
        if result == "string | null":
            call = f"{call} ?? null"
        if wrapper:
            call = f"{wrapper}({call})"
        js.append(f"    if ({condition}) return {call};")
        native.append(f'    ctx.registerFunction("{target}", [](choc::javascript::ArgumentList v) -> choc::value::Value {{')
        native.append(f"        if (v.size() != {len(inputs)}) return {{}};")
        values = ", ".join(arg.cpp for arg in chosen)
        native.extend("        "+line for line in native_body(f, values, result, enums))
        native.append("    });")


def direct(module, method, overloads, enums, types):
    """Returns a C++ function that checks its arguments itself, or None if the method needs JavaScript."""
    script = []
    module.prepare(method, overloads, script)
    lines = module.DIRECT.get(method, None if script else [])
    generated = [f for f in overloads if f["policy"] != "noise vector"]
    results = {result_type(f) for f in generated}
    if lines is None or not results <= {"void", "number", "boolean"}:
        return None
    arguments = [[convert(p["type"], i, 0, enums, module.NAME) for i, p in enumerate(f["params"])] for f in generated]
    if not all(arg.local for args in arguments for arg in args):
        return None
    code = [f"inline js::JSValue {method}_(Arguments& a) {{", *("    " + line for line in lines)]
    if any(p["optional"] for f in overloads for p in f["params"]):
        code.append("    a.trim();")
    arguments = iter(arguments)
    for f in overloads:
        if f["policy"] == "noise vector":
            emit(module, f, 0, enums, [], [], types)
            continue
        args = next(arguments)
        types.extend(signature(f, args, result_type(f)))
        for count in range(sum(not p["optional"] for p in f["params"]), len(args) + 1):
            chosen = args[:count]
            values = ", ".join(f"ofFloatColor(v{i})" if p["type"].endswith("ofFloatColor &") else f"ofVec2f(v{i})" if arg.local == "Point" else f"v{i}"
                               for i, (p, arg) in enumerate(zip(f["params"], chosen)))
            call = f"{f['name']}({values})"
            body = [f"{call};", "return a.undefined();"] if result_type(f) == "void" else [f"return a.result({call});"]
            code.append(f"    if (a.size == {count}) {{")
            for local, group in groupby(enumerate(chosen), lambda item: item[1].local):
                code.append(f"        {local} {', '.join(f'v{i}' for i, _ in group)};")
            reads = " && ".join(f"a.read({i}, v{i}" + (f", {{ {arg.choices} }}" if arg.choices else "") + ")" for i, arg in enumerate(chosen))
            if reads:
                code.append(f"        if ({reads}) {{")
                code.extend("            " + line for line in body)
                code.append("        }")
            else:
                code.extend("        " + line for line in body)
            code.append("    }")
    return code + [f'    return a.invalid("of.{method}");', "}", ""]


def split_literals(js, tag):
    # MSVC limits individual string literals to 16 KiB. Adjacent literals
    # concatenate without changing the JavaScript scope or registration order.
    split = len("\n".join(js).encode()) > 15000
    size = 0
    lines = []
    for line in js:
        size += len(line.encode()) + 1
        if split and size > 12000:
            lines.append(')' + tag + '" R"' + tag + '(')
            size = len(line.encode()) + 1
        lines.append(line)
    return lines


def render(module, model, enums):
    name = module.NAME
    target = getattr(module, "OBJECT", "of")
    native = ['// Generated by tools/bindings/generate.py. Do not edit.', '#pragma once',
              '#include "ofMain.h"', '#include "helpers.h"', *(f'#include "{path}"' for path in getattr(module, "INCLUDES", ())), '']
    # Modules with DIRECT avoid JavaScript and CHOC where possible.
    fast, functions = hasattr(module, "DIRECT"), []
    register = [f'inline void registerGenerated{name}(choc::javascript::Context& ctx' + (', ofxChocDirect::Engine& engine' if fast else '') + ')', '{']
    calls = []
    tag = name.lower()
    js = ['    ctx.run(R"' + tag + '((() => {', *module.PRELUDE]
    types = []
    for enum in getattr(module, "ENUMS", ()):
        for key, value in enums[enum].items():
            prop = getattr(module, "ENUM_NAMES", {}).get(key, key.removeprefix("OF_"))
            js.append(f"{target}.{prop} = {value};")
            types.append(f"  readonly {prop}: {value};")
    for method, overloads in grouped(model).items():
        code = direct(module, method, overloads, enums, types) if fast else None
        if code:
            functions.extend(code)
            register.append(f'    of.add<ofxChocDirect{name}::{method}_>("{method}");')
            continue
        js.append(f"{target}.{method} = (...a) => {{")
        module.prepare(method, overloads, js)
        if any(p["optional"] for f in overloads for p in f["params"]):
            js.append("    while (a.length && a[a.length - 1] === undefined) a.pop();")
        for ordinal, f in enumerate(overloads):
            emit(module, f, ordinal, enums, calls, js, types)
        js.extend([f'    throw new TypeError("Invalid arguments for {target}.{method}");', '};'])
    js.extend([*module.ALIASES, '})())'+tag+'");', '}'])
    if fast:
        native[3:3] = ['#include "directCalls.h"']
        native.extend([f'namespace ofxChocDirect{name} {{', 'using namespace ofxChocDirect;', '', *functions, f'}} // namespace ofxChocDirect{name}', ''])
        register.insert(2, '    ofxChocDirect::Namespace of(engine);')
    native.extend(register + calls)
    native.extend(split_literals(js, tag))
    return "\n".join(native)+"\n", types+module.EXTRA_TYPES
