"""Functions of ofFileUtils.h. The classes are in file.py, directory.py and file_path.py."""
NAME = "Files"
HEADER = "utils/ofFileUtils.h"
PRELUDE = []
ALIASES = []
EXTRA_TYPES = []


def policy(f):
    if f["deprecated"]:
        return "skip: deprecated"
    if f["name"] in ("ofBufferFromFile", "ofBufferToFile"):
        return "skip: written by hand in file.py for typed arrays and strings"
    if f["name"] in ("ofToDataPathFS", "ofPathToString"):
        return "skip: native path object"
    return "generated"


def prepare(method, overloads, js):
    pass
