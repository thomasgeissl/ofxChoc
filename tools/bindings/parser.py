import json
import re
import shlex
import subprocess
import sys


def nodes(database, clang, header):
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
    cmd = [clang, *flags, "-x", "c++", "-fsyntax-only", "-Wno-pragma-once-outside-header", "-Wno-unneeded-internal-declaration",
           "-Xclang", "-ast-dump=json", "-Xclang", "-ast-dump-filter=of", str(header)]
    text = subprocess.check_output(cmd, cwd=entry["directory"], text=True)
    # A filtered dump is a stream of JSON objects, one per matching declaration.
    decoder = json.JSONDecoder()
    pos = 0
    while pos < len(text):
        if text[pos].isspace():
            pos += 1
            continue
        node, pos = decoder.raw_decode(text, pos)
        yield node


def declarations(database, clang, header, enums):
    seen = set()
    for node in nodes(database, clang, header):
        if node["kind"] == "EnumDecl" and node.get("name") and node["name"].startswith("of"):
            values = {}
            value = -1
            for item in node.get("inner", []):
                if item["kind"] == "EnumConstantDecl":
                    value = next((int(c["value"]) for c in item.get("inner", [])
                                  if c["kind"] == "ConstantExpr"), value + 1)
                    values[item["name"]] = value
            if values:
                enums[node["name"]] = values
        if node.get("loc", {}).get("file") != str(header):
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
        params = [dict(name=p.get("name", "arg"), type=p["type"]["qualType"], optional="init" in p)
                  for p in children if p["kind"] == "ParmVarDecl"]
        brief = next((text["text"].strip()
                      for comment in children if comment["kind"] == "FullComment"
                      for block in comment.get("inner", []) if block.get("name") == "brief"
                      for para in block.get("inner", [])
                      for text in para.get("inner", []) if text["kind"] == "TextComment"), "")
        yield dict(brief=brief, name=name, js=name[2].lower()+name[3:], signature=signature,
                   result=signature.split(" (")[0], params=params,
                   deprecated=any(p["kind"] == "DeprecatedAttr" for p in children))
