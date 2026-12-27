"""Value-class adapter for ofVec3f."""
from emitters import values
from modules.vec2 import vector_policy

NAME = "Vec3"
HEADER = "math/ofVec3f.h"
CLASS = "ofVec3f"

BODY = """
    constructor(x=0, y=0, z=0) { if (x && typeof x === "object") ({x, y=0, z=0} = x); this.x=x; this.y=y; this.z=z; }
    add(v)                      { return new Vec3(this.x+v.x, this.y+v.y, this.z+v.z); }
    sub(v)                      { return new Vec3(this.x-v.x, this.y-v.y, this.z-v.z); }
    mul(s)                      { return new Vec3(this.x*s, this.y*s, this.z*s); }
    div(s)                      { return new Vec3(this.x/s, this.y/s, this.z/s); }
    dot(v)                      { return this.x*v.x + this.y*v.y + this.z*v.z; }
    cross(v)                    {
        return new Vec3(this.y*v.z - this.z*v.y,
                        this.z*v.x - this.x*v.z,
                        this.x*v.y - this.y*v.x);
    }
    length()                    { return Math.sqrt(this.x*this.x + this.y*this.y + this.z*this.z); }
    lengthSquared()             { return this.x*this.x + this.y*this.y + this.z*this.z; }
    normalize()                 { const l=this.length(); return l>0 ? this.mul(1/l) : new Vec3(); }
    distance(v)                 { return this.sub(v).length(); }
    lerp(v, t)                  {
        return new Vec3(this.x+(v.x-this.x)*t, this.y+(v.y-this.y)*t, this.z+(v.z-this.z)*t);
    }
    set(x, y, z=0)              { if (x && typeof x === "object") ({x, y=0, z=0} = x); this.x=x; this.y=y; this.z=z; return this; }
    clone()                     { return new Vec3(this.x, this.y, this.z); }
    xy()                        { return new of.Vec2(this.x, this.y); }
    toArray()                   { return [this.x, this.y, this.z]; }
    toString()                  { return 'Vec3('+this.x+', '+this.y+', '+this.z+')'; }
"""
POINT = "{ x: number; y: number; z: number }"
TYPES = f"""
  add(v: {POINT}): OfVec3;
  sub(v: {POINT}): OfVec3;
  mul(s: number): OfVec3;
  div(s: number): OfVec3;
  dot(v: {POINT}): number;
  cross(v: {POINT}): OfVec3;
  length(): number;
  lengthSquared(): number;
  normalize(): OfVec3;
  distance(v: {POINT}): number;
  lerp(v: {POINT}, t: number): OfVec3;
  set(x: number, y: number, z?: number): this;
  set(v: {{ x: number; y: number; z?: number }}): this;
  clone(): OfVec3;
  xy(): OfVec2;
  toArray(): [number, number, number];
  toString(): string;
"""
STATIC_TYPES = """
  new(x?: number, y?: number, z?: number): OfVec3;
  new(v: { x: number; y: number; z?: number }): OfVec3;
"""

# Rounding can push the cosine above 1, and then the native functions return NaN.
HELPERS = """inline float angleRad(const ofVec3f& a, const ofVec3f& b) {
    const auto m = a.getNormalized(), n = b.getNormalized();
    if (m.lengthSquared() == 0 || n.lengthSquared() == 0) return glm::half_pi<float>(); // as in the native function
    return std::atan2(m.getCrossed(n).length(), m.dot(n));
}
inline float angle(const ofVec3f& a, const ofVec3f& b) { return glm::degrees(angleRad(a, b)); }
inline bool aligned(const ofVec3f& a, const ofVec3f& b, float tolerance = 0.0001f) { return angle(a, b) < tolerance; }
inline bool alignedRad(const ofVec3f& a, const ofVec3f& b, float tolerance = 0.0001f) { return angleRad(a, b) < tolerance; }""".split("\n")
EXPRESSIONS = {"angle": "angle(o, {values})", "angleRad": "angleRad(o, {values})",
               "align": "aligned(o, {values})", "isAligned": "aligned(o, {values})",
               "alignRad": "alignedRad(o, {values})", "isAlignedRad": "alignedRad(o, {values})"}


def policy(f):
    return vector_policy(f, CLASS)


def render(module, model, enums):
    return values.render(module, model, enums)
