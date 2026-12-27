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
    cmd = [clang, *flags, "-x", "c++", "-fsyntax-only", "-Wno-pragma-once-outside-header", "-Wno-unneeded-internal-declaration", "-Wno-unused-const-variable",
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


def brief_comment(children):
    return next((text["text"].strip()
                      for comment in children if comment["kind"] == "FullComment"
                      for block in comment.get("inner", []) if block.get("name") == "brief"
                      for para in block.get("inner", [])
                      for text in para.get("inner", []) if text["kind"] == "TextComment"), "")


def enum_value(node, default):
    """Find an explicit value, which may be wrapped in implicit casts."""
    for child in node.get("inner", []):
        if child["kind"] == "ConstantExpr" and "value" in child:
            return int(child["value"])
        value = enum_value(child, None)
        if value is not None:
            return value
    return default


def read_enum(node, enums):
    if node["kind"] == "EnumDecl" and node.get("name") and node["name"].startswith("of"):
        values = {}
        value = -1
        for item in node.get("inner", []):
            if item["kind"] == "EnumConstantDecl":
                value = enum_value(item, value + 1)
                values[item["name"]] = value
        if values:
            enums[node["name"]] = values


def declarations(database, clang, header, enums):
    seen = set()
    for node in nodes(database, clang, header):
        read_enum(node, enums)
        if node.get("loc", {}).get("file") != str(header):
            continue
        if node["kind"] == "FunctionTemplateDecl":
            node = next(n for n in node["inner"] if n["kind"] == "FunctionDecl")
        if node["kind"] != "FunctionDecl" or not re.match(r"ofx?[A-Z]", node["name"]):
            continue
        name = node["name"]
        signature = node["type"]["qualType"]
        if (name, signature) in seen:
            continue
        seen.add((name, signature))
        children = node.get("inner", [])
        params = [dict(name=p.get("name", "arg"), type=p["type"]["qualType"], optional="init" in p)
                  for p in children if p["kind"] == "ParmVarDecl"]
        brief = brief_comment(children)
        short = re.sub(r"^ofx?", "", name)
        yield dict(brief=brief, name=name, js=short[0].lower()+short[1:], signature=signature,
                   result=signature.split(" (")[0], params=params,
                   deprecated=any(p["kind"] == "DeprecatedAttr" for p in children))


def class_members(database, clang, header, enums, class_name):
    """Read public constructors, methods and static constants of a class, nested class or class template."""
    for node in nodes(database, clang, header):
        read_enum(node, enums)
        if node.get("loc", {}).get("file") != str(header) or node.get("name") != class_name.split("::")[0]:
            continue
        records = [node] if node["kind"] == "CXXRecordDecl" else node.get("inner", [])
        for nested in class_name.split("::")[1:]:
            records = [child for record in records for child in record.get("inner", [])
                       if child["kind"] == "CXXRecordDecl" and child.get("name") == nested]
        for record in records:
            if record["kind"] != "CXXRecordDecl" or not record.get("completeDefinition"):
                continue
            public = record.get("tagUsed") == "struct"
            for member in record["inner"]:
                if member["kind"] == "AccessSpecDecl":
                    public = member["access"] == "public"
                    continue
                if not public or member.get("isImplicit"):
                    continue
                if member["kind"] == "FunctionTemplateDecl":
                    member = next((child for child in member["inner"]
                                   if child["kind"] in ("CXXConstructorDecl", "CXXMethodDecl")), {})
                kind = member.get("kind")
                static = member.get("storageClass") == "static"
                if kind not in ("CXXConstructorDecl", "CXXMethodDecl") and not (kind == "VarDecl" and static):
                    continue
                sig = member["type"]["qualType"]
                name = member["name"]
                params = [dict(name=p.get("name", "arg"), type=p["type"]["qualType"],
                               optional="init" in p) for p in member.get("inner", [])
                          if p["kind"] == "ParmVarDecl"]
                yield dict(brief=brief_comment(member.get("inner", [])), name=name, js="constructor" if kind == "CXXConstructorDecl" else name,
                           signature=sig, result=sig.partition("(")[0].strip(), params=params,
                           static=static, constant=kind == "VarDecl", kind=kind,
                           deprecated=any(p["kind"] == "DeprecatedAttr" for p in member.get("inner", [])))
