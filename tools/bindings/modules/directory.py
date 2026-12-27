"""Native object adapter for ofDirectory."""
from emitters import objects
from model import Argument
from modules import file

NAME = "Directory"
CPP = "ofxChocFiles::Directory"
TS = "OfDirectory"
HEADER = "utils/ofFileUtils.h"
CLASS = "ofDirectory"
TARGET = "of.Directory"
VERTEX = "glm::vec3"
INCLUDES = ("fileAccess.h",)
STORES = (("ofxChocFiles::File", "files"),)
RESULTS = {
    "ofFile": ("OfFile", "_ofFile_wrap", "return toJS(files.add({}));"),
    "const std::vector<ofFile> &": ("OfFile[]", "asFiles", """const auto list = {};
return choc::value::createArray(uint32_t(list.size()), [&](uint32_t i) {{ return files.add(list[i]); }});"""),
}
SORT_MODES = ("SORT_FAST", "SORT_NATURAL", "SORT_BY_DATE")
PRELUDE = ["const asFiles = ids => Array.from(ids, id => _ofFile_wrap(id));"]
EXTRA_NATIVE = []
EXTRA_JS = ["    [Symbol.iterator]() { return this.getFiles()[Symbol.iterator](); }"]
EXTRA_TYPES = ["  /** Iterate over getFiles(). */", "  [Symbol.iterator](): Iterator<OfFile>;"]
EPILOGUE = [f"Object.assign(Directory, {{ {', '.join(f'{k}: {i}' for i, k in enumerate(SORT_MODES))} }});"]


def policy(f):
    name = f["name"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator"):
        return "skip: C++ operator, use getAbsolutePath or getFile"
    if name.endswith("FS"):
        return "skip: native path object"
    if name in ("begin", "end", "rbegin", "rend"):
        return "skip: C++ iterator, use for...of"
    f["result"] = f["result"].removeprefix("std::") if f["result"] == "std::size_t" else f["result"]
    file.rename(f)
    return "native method"


def argument(param, var, offset, enums):
    kind = param["type"].removeprefix("const ").removesuffix(" &").removeprefix("ofDirectory::")
    if kind == "SortMode":
        return Argument("0 | 1 | 2", f"[0, 1, 2].includes({var})", [var],
                        f"static_cast<ofDirectory::SortMode>(fromJS<int>(v[{offset}]))")
    if kind == "std::size_t":
        return Argument("number", f"Number.isInteger({var}) && {var} >= 0 && {var} < this.size()", [var],
                        f"fromJS<size_t>(v[{offset}])")
    return file.argument(param, var, offset, enums)


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    cpp, lines = objects.render(module, model, enums)
    lines[-1:] = [*(f"  readonly {k}: {i};" for i, k in enumerate(SORT_MODES)), "}"]
    return cpp, lines
