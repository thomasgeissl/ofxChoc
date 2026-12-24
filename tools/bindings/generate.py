"""Generate QuickJS math bindings from the Clang AST using only Python's stdlib."""
import argparse
import json
from pathlib import Path
import re
import shlex
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
HEADER = ROOT.parents[1] / "libs/openFrameworks/math/ofMath.h"
OUT = ROOT / "src/ofBindings/0-12-1/generatedMath.h"
TYPES = ROOT / "examples-js/of.d.ts"
BEGIN = "  // BEGIN generated ofMath"
END = "  // END generated ofMath"


def declarations(database, clang):
    if not database.exists():
        sys.exit(f"Missing {database}. Configure CMake with -DCMAKE_EXPORT_COMPILE_COMMANDS=ON")
    entries = json.loads(database.read_text())
    entry = next((e for e in entries if e["file"].endswith("ofJsRuntime/src/main.cpp")), None)
    if not entry:
        sys.exit("The compilation database must include ofJsRuntime/src/main.cpp")
    args = entry.get("arguments") or shlex.split(entry["command"])
    flags = []
    it = iter(args[1:])
    for arg in it:
        if arg in ("-o", "-x", "-MF", "-MT"):
            next(it)
        elif arg not in ("-c", "-MD", "-MMD", "-fobjc-arc", entry["file"]) and not arg.startswith("-xobjective"):
            flags.append(arg)
    cmd = [clang, *flags, "-x", "c++", "-fsyntax-only", "-Wno-pragma-once-outside-header",
           "-Xclang", "-ast-dump=json", "-Xclang", "-ast-dump-filter=of", str(HEADER)]
    text = subprocess.check_output(cmd, cwd=entry["directory"], text=True)
    # A filtered dump is a stream of JSON objects, one per matching declaration.
    decoder = json.JSONDecoder()
    pos = 0
    seen = set()
    while pos < len(text):
        if text[pos].isspace():
            pos += 1
            continue
        node, pos = decoder.raw_decode(text, pos)
        if node.get("loc", {}).get("file") != str(HEADER):
            continue
        if node["kind"] == "FunctionTemplateDecl":
            node = next(n for n in node["inner"] if n["kind"] == "FunctionDecl")
        if node["kind"] != "FunctionDecl" or not re.match(r"of[A-Z]", node["name"]):
            continue
        name = node["name"]
        signature = node["type"]["qualType"]
        if (name, signature) in seen:
            continue
        seen.add((name, signature))
        children = node.get("inner", [])
        params = [dict(name=p["name"], type=p["type"]["qualType"], optional="init" in p)
                  for p in children if p["kind"] == "ParmVarDecl"]
        brief = next((text["text"].strip()
                      for comment in children if comment["kind"] == "FullComment"
                      for block in comment.get("inner", []) if block.get("name") == "brief"
                      for para in block.get("inner", [])
                      for text in para.get("inner", []) if text["kind"] == "TextComment"), "")
        yield dict(brief=brief, name=name, js=name[2].lower()+name[3:], signature=signature,
                   result=signature.split(" (")[0], params=params,
                   deprecated=any(p["kind"] == "DeprecatedAttr" for p in children))


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if "const Q &" in f["signature"]:
        return "skip: mixed numeric template collapses to JS number"
    if "glm::vec" in f["signature"]:
        return "noise vector"
    if "vectype" in f["signature"]:
        return "2D adapter"
    return "scalar"


CPP_TYPES = {"float": "float", "int": "int", "bool": "bool", "unsigned long": "unsigned long",
             "const T &": "float", "const Type &": "float"}


def emit(f, native, js, types):
    params = f["params"]
    name, method = f["name"], f["js"]
    intersection = name == "ofLineSegmentIntersection"
    vector = f["policy"] == "2D adapter"
    if intersection:
        params = params[:-1]  # Return the output parameter as a point or null.
    if f["policy"] == "noise vector":
        if "vec2" in f["signature"]:
            types.append(f"  {method}(p: {{ x: number; y: number; z?: number; w?: number }}): number;")
        return  # The vector variants forward to the scalar overloads in ofMath.cpp.

    args, ts, checks, flat = [], [], [], []
    for i, p in enumerate(params):
        t = p["type"]
        var = f"a[{i}]"
        if t == "const vectype &":
            kind = "{ x: number; y: number }"
            args.append(f"ofVec2f(numVal(v[{len(flat)}]), numVal(v[{len(flat)+1}]))")
            checks.append(f"point({var})")
            flat.extend([var+".x", var+".y"])
        else:
            kind = "boolean" if t == "bool" else "number"
            args.append(f"fromJS<{CPP_TYPES[t]}>(v[{len(flat)}])")
            flat.append(var)
            check = f'typeof {var} === "boolean"' if t == "bool" else f"Number.isFinite({var})"
            checks.append(check)
        ts.append(p["name"] + ("?" if p["optional"] else "") + ": " + kind)

    result = "number"
    if intersection:
        result = "OfVec2 | null"
    elif vector:
        result = "OfVec2"
    elif f["result"] == "bool" or name == "ofIsFloatEqual":
        result = "boolean"
    elif f["result"] == "void":
        result = "void"
    if f.get("brief"):
        types.append("  /** " + f["brief"] + " */")
    types.append(f"  {method}({', '.join(ts)}): {result};")
    required = sum(not p["optional"] for p in params)
    for count in range(required, len(params)+1):
        inputs = flat if vector else flat[:count]
        target = f"_ofMath_{method}_{count}"
        condition = " && ".join([f"a.length === {count}", *checks[:count]])
        call = f"{target}({', '.join(inputs)})"
        if vector:
            call = f"asVec({call})"
        js.append(f"    if ({condition}) return {call};")
        native.append(f'    ctx.registerFunction("{target}", [](choc::javascript::ArgumentList v) -> choc::value::Value {{')
        native.append(f"        if (v.size() != {len(inputs)}) return {{}};")
        if name == "ofNextPow2":
            native.append("        if (!(numVal(v[0]) >= 0 && numVal(v[0]) <= 1073741824)) return {};")
        if name == "ofSetRandomSeed":
            native.append("        if (!(numVal(v[0]) >= 0 && numVal(v[0]) <= 4294967295.0)) return {};")
        values = ", ".join(args[:count])
        expr = f"{name}({values})"
        if vector:
            if intersection:
                native.extend(["        ofVec2f p;", f"        if (!{name}({values}, p)) return {{}};"])
            else:
                native.append(f"        auto p = {expr};")
            native.append('        return choc::value::createObject("", "x", p.x, "y", p.y);')
        elif result == "void":
            native.extend([f"        {expr};", "        return {};"])
        else:
            native.append(f"        return toJS({expr});")
        native.append("    });")


def render(model):
    native = ['// Generated by tools/bindings/generate.py. Do not edit.', '#pragma once',
              '#include "ofMain.h"', '#include "helpers.h"', '',
              'inline void registerGeneratedMath(choc::javascript::Context& ctx)', '{']
    js = ['    ctx.run(R"math((() => {',
          'const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);',
          'const asVec = p => p == null ? null : new of.Vec2(p.x, p.y);']
    types = [BEGIN]
    groups = {}
    for f in model:
        if not f["policy"].startswith("skip"):
            groups.setdefault(f["js"], []).append(f)
    for method, overloads in groups.items():
        js.append(f"of.{method} = (...a) => {{")
        if any(f["policy"] == "noise vector" for f in overloads):
            js.extend(['    if (a.length === 1 && point(a[0])) {',
                       '        const {x,y,z,w} = a[0];',
                       '        a = w !== undefined ? [x,y,z,w] : z !== undefined ? [x,y,z] : [x,y];',
                       '    }'])
        if method in ("nextPow2", "setRandomSeed"):
            limit = 1073741824 if method == "nextPow2" else 4294967295
            js.append(f'    if (!Number.isInteger(a[0]) || a[0] < 0 || a[0] > {limit}) throw new RangeError("of.{method} expects 0..{limit}");')
        if any(p["optional"] for f in overloads for p in f["params"]):
            js.append("    while (a.length && a[a.length - 1] === undefined) a.pop();")
        for f in overloads:
            emit(f, native, js, types)
        js.extend([f'    throw new TypeError("Invalid arguments for of.{method}");', '};'])
    js.extend(['of.norm = of.normalize;', '})())math");', '}'])
    types.extend(['  norm(value: number, min: number, max: number): number;', END])
    return "\n".join(native+js)+"\n", "\n".join(types)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path, default=ROOT / "build")
    parser.add_argument("--clang", default="clang++")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--coverage", action="store_true")
    parser.add_argument("--json", type=Path)
    opts = parser.parse_args()
    model = list(declarations(opts.build / "compile_commands.json", opts.clang))
    if not model:
        sys.exit("No ofMath declarations found")
    for f in model:
        f["policy"] = policy(f)
    if opts.json:
        opts.json.write_text(json.dumps(model, indent=2)+"\n")
    skipped = [f for f in model if f["policy"].startswith("skip")]
    print(f"{len(model)-len(skipped)}/{len(model)} signatures supported")
    if opts.coverage:
        for f in model:
            print(f["name"], f["signature"], "-", f["policy"])
        return
    cpp, types = render(model)
    original = TYPES.read_text()
    start, end = original.index(BEGIN), original.index(END)+len(END)
    for path, data in [(OUT, cpp), (TYPES, original[:start]+types+original[end:])]:
        if not path.exists() or path.read_text() != data:
            if opts.check:
                sys.exit(f"Out of date: {path}")
            path.write_text(data)


if __name__ == "__main__":
    main()
