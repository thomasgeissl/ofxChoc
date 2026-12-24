def replace_block(text, name, lines):
    begin = f"  // BEGIN generated of{name}"
    end = f"  // END generated of{name}"
    return text[:text.index(begin)] + "\n".join([begin, *lines, end]) + text[text.index(end)+len(end):]


def signature(f, args, result):
    params = [("varName" if p["name"] == "var" else p["name"]) + ("?" if p["optional"] else "") + ": " + arg.ts
              for p, arg in zip(f["params"], args)]
    if f["brief"]:
        yield "  /** " + f["brief"].replace("*/", "* /") + " */"
    yield f"  {f['js']}({', '.join(params)}): {result};"
