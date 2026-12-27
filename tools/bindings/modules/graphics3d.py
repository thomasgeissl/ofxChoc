NAME = "3dGraphics"
HEADER = "graphics/of3dGraphics.h"
EXTRA_HEADERS = ("3d/of3dUtils.h",)
PRELUDE = [
    'const vec3 = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);',
    'const asVec = p => new of.Vec2(p.x, p.y);',
    'const asVec3 = p => new of.Vec3(p.x, p.y, p.z);',
]
ALIASES = []
DIRECT = {}
EXTRA_TYPES = []


def policy(f):
    return "skip: deprecated" if f["deprecated"] else "generated"


def prepare(method, overloads, js):
    if method.endswith("Resolution") and method.startswith("set"):
        js.append('    if (a.some(n => !Number.isInteger(n) || n < 0 || n > 2147483647)) throw new RangeError("Invalid resolution");')
