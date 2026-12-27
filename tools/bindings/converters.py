from model import Argument

SHAPES = {
    "glm::vec2": ("vec2", ("x", "y")),
    "glm::vec3": ("vec3", ("x", "y", "z")),
    "ofRectangle": ("rect", ("x", "y", "width", "height")),
    "ofColor": ("color", ("r", "g", "b", "a")),
    "ofFloatColor": ("color", ("r", "g", "b", "a")),
    "vectype": ("point", ("x", "y")),
}


def convert(t, index, offset, enums, module):
    var = f"a[{index}]"
    slot = f"v[{offset}]"
    base = t.removeprefix("const ").removesuffix(" &")
    if base == "glm::mat4":
        inputs = [f"{var}[{i}]" for i in range(16)]
        elements = ", ".join(f"fromJS<float>(v[{offset+i}])" for i in range(16))
        return Argument("readonly number[] | Float32Array",
                        f"({var} instanceof Float32Array || Array.isArray({var})) && {var}.length === 16 && Array.from({var}).every(Number.isFinite)",
                        inputs, f"glm::mat4({elements})")
    if base.startswith("std::vector<glm::vec"):
        dim = 3 if "vec3" in base else 2
        fields = ", ".join("p."+k for k in "xyz"[:dim])
        ts = "ReadonlyArray<{ x: number; y: number" + ("; z: number" if dim == 3 else "") + " }>"
        return Argument(ts, f"Array.isArray({var}) && {var}.every(vec{dim})",
                        [f"{var}.flatMap(p => [{fields}])"], "points")
    if base in SHAPES:
        test, fields = SHAPES[base]
        inputs = [f"{var}.{field}" for field in fields]
        if test == "color":
            inputs[-1] += " ?? 255"
        ts = "{ " + "; ".join(k + ("?" if k == "a" else "") + ": number" for k in fields) + " }"
        args = ", ".join(f"numVal(v[{offset+i}])" for i in range(len(fields)))
        ctor = {"vectype": "ofVec2f", "ofFloatColor": "ofColor"}.get(base, base)
        cpp = f"{ctor}({args})"
        if base == "ofFloatColor":
            cpp = f"ofFloatColor({cpp})"
        local = {"vectype": "Point", "ofFloatColor": "ofColor"}.get(base, base)
        return Argument(ts, f"{test}({var})", inputs, cpp, local)
    if base == "of::filesystem::path":
        # CHOC cuts strings at NUL characters, which would name another file.
        return Argument("string", f'typeof {var} === "string" && !{var}.includes("\\0")', [var],
                        f"of::filesystem::path(fromJS<std::string>({slot}))")
    if base in enums:
        values = list(enums[base].values())
        return Argument(" | ".join(map(str, values)), f"{values}.includes({var})", [var],
                        f"static_cast<{base}>(fromJS<int>({slot}))", base, ", ".join(map(str, values)))
    if base == "double":
        return Argument("number", f"Number.isFinite({var})", [var], f"numVal({slot})", "double")
    if base == "uint64_t":
        return Argument("number", f"Number.isSafeInteger({var}) && {var} > 0",
                        [var], f"fromJS<uint64_t>({slot})")
    if module in ("Utils", "AppRunner", "Events", "Directory"):
        if base == "std::vector<std::string>":
            check = f'Array.isArray({var}) && Array.from({var}).every(s => typeof s === "string")'
            return Argument("readonly string[]", check, [var], "strings")
        if base == "std::string":
            return Argument("string", f'typeof {var} === "string"', [var], f"fromJS<std::string>({slot})")
        if base == "uint32_t":
            check = f"Number.isInteger({var}) && {var} >= 0 && {var} <= 1114111 && ({var} < 55296 || {var} > 57343)"
            return Argument("number", check, [var], f"fromJS<uint32_t>({slot})")
        if base == "char":
            check = f'typeof {var} === "string" && {var}.length === 1 && {var}.charCodeAt(0) < 128'
            return Argument("string", check, [f"{var}.charCodeAt(0)"], f"fromJS<char>({slot})")
        if base == "T":
            return Argument("number", f"Number.isFinite({var})", [var], f"numVal({slot})")
    if base == "std::string" or (base == "T" and module == "Graphics"):
        return Argument("string | number", f'(typeof {var} === "string" || Number.isFinite({var}))',
                        [f"String({var})"], f"fromJS<std::string>({slot})", "std::string")
    if base == "size_t":
        check = f"Number.isSafeInteger({var}) && {var} >= 0 && {var} <= 4294967295"
        return Argument("number", check, [var], f"fromJS<size_t>({slot})", "size_t")
    if base == "bool":
        return Argument("boolean", f'typeof {var} === "boolean"', [var], f"fromJS<bool>({slot})", "bool")
    if base in ("T", "Type"):
        base = "float"
    if base not in ("int", "float", "unsigned long"):
        raise ValueError(f"No converter for {t}")
    check = f"Number.isFinite({var})"
    if base == "int" and module != "Math":
        check = f"({check} && {var} >= -2147483648 && {var} <= 2147483647)"
    return Argument("number", check, [var], f"fromJS<{base}>({slot})", "" if base == "unsigned long" else base)
