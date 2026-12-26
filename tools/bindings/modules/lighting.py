"""Functions of ofLight.h. The class is in light.py."""
NAME = "Lighting"
HEADER = "gl/ofLight.h"
ENUMS = ("ofLightType",)
PRELUDE = ['const color = c => c && [c.r, c.g, c.b, c.a ?? 255].every(Number.isFinite);',
           'const asColor = c => new of.Color(c.r, c.g, c.b, c.a);']
ALIASES = []
DIRECT = {}
EXTRA_TYPES = []


def policy(f):
    if f["name"] == "ofGetGlobalAmbientColor":
        f["result"] = "ofFloatColor"
    if f["name"] == "ofLightsData":
        return "skip: native object"
    return "generated"


def prepare(method, overloads, js):
    if method == "setGlobalAmbientColor":
        js.append("    if (color(a[0])) a[0] = new of.Color(a[0]).clamp();")
