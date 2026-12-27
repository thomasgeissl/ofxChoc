"""Static functions of ofFilePath."""
NAME = "FilePath"
HEADER = "utils/ofFileUtils.h"
CLASS = "ofFilePath"
OBJECT = "of.FilePath"
PRELUDE = ["of.FilePath = {};"]
ALIASES = []
EXTRA_TYPES = []
INCLUDES = ("fileAccess.h",)


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if f["name"].endswith("FS"):
        return "skip: native path object"
    # The native createEnclosingDirectory() returns false for folders that it created.
    f["name"] = f"{'ofxChocFiles' if f['name'] == 'createEnclosingDirectory' else 'ofFilePath'}::{f['name']}"
    for p in f["params"]:
        p["name"] = {"bRelativeToData": "relativeToData", "bRecursive": "recursive"}.get(p["name"], p["name"].lstrip("_"))
    return "generated"


def prepare(method, overloads, js):
    pass
