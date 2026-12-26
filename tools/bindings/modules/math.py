NAME = "Math"
HEADER = "math/ofMath.h"
PRELUDE = ['const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);',
           'const asVec = p => p == null ? null : new of.Vec2(p.x, p.y);']
ALIASES = ['of.norm = of.normalize;']
# C++ instead of the JavaScript in prepare(), see directCalls.h
DIRECT = {"noise": ["a.spread();"], "signedNoise": ["a.spread();"]}
EXTRA_TYPES = ['  norm(value: number, min: number, max: number): number;']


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


def prepare(method, overloads, js):
    if any(f["policy"] == "noise vector" for f in overloads):
        js.extend(['    if (a.length === 1 && point(a[0])) {',
                   '        const {x,y,z,w} = a[0];',
                   '        a = w !== undefined ? [x,y,z,w] : z !== undefined ? [x,y,z] : [x,y];',
                   '    }'])
    if method in ("nextPow2", "setRandomSeed"):
        limit = 1073741824 if method == "nextPow2" else 4294967295
        js.append(f'    if (!Number.isInteger(a[0]) || a[0] < 0 || a[0] > {limit}) throw new RangeError("of.{method} expects 0..{limit}");')
