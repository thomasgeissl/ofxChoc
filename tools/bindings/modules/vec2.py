"""Value-class adapter for ofVec2f."""
from emitters import values

NAME = "Vec2"
HEADER = "math/ofVec2f.h"
CLASS = "ofVec2f"

# These methods keep their earlier meaning and double precision, and never change the vector.
BODY = """
    constructor(x=0, y=0)      { if (x && typeof x === "object") ({x, y=0} = x); this.x=x; this.y=y; }
    add(v)                     { return new Vec2(this.x+v.x, this.y+v.y); }
    sub(v)                     { return new Vec2(this.x-v.x, this.y-v.y); }
    mul(s)                     { return new Vec2(this.x*s, this.y*s); }
    div(s)                     { return new Vec2(this.x/s, this.y/s); }
    dot(v)                     { return this.x*v.x + this.y*v.y; }
    length()                   { return Math.sqrt(this.x*this.x + this.y*this.y); }
    lengthSquared()            { return this.x*this.x + this.y*this.y; }
    normalize()                { const l=this.length(); return l>0 ? this.mul(1/l) : new Vec2(); }
    distance(v)                { return this.sub(v).length(); }
    lerp(v, t)                 { return new Vec2(this.x+(v.x-this.x)*t, this.y+(v.y-this.y)*t); }
    rotate(deg)                {
        const r=deg*Math.PI/180, c=Math.cos(r), s=Math.sin(r);
        return new Vec2(this.x*c - this.y*s, this.x*s + this.y*c);
    }
    set(x, y)                  { if (x && typeof x === "object") ({x, y=0} = x); this.x=x; this.y=y; return this; }
    clone()                    { return new Vec2(this.x, this.y); }
    toArray()                  { return [this.x, this.y]; }
    toString()                 { return 'Vec2('+this.x+', '+this.y+')'; }
    static fromAngle(deg, len=1) {
        const r=deg*Math.PI/180;
        return new Vec2(Math.cos(r)*len, Math.sin(r)*len);
    }
"""
POINT = "{ x: number; y: number }"
TYPES = f"""
  add(v: {POINT}): OfVec2;
  sub(v: {POINT}): OfVec2;
  mul(s: number): OfVec2;
  div(s: number): OfVec2;
  dot(v: {POINT}): number;
  length(): number;
  lengthSquared(): number;
  normalize(): OfVec2;
  distance(v: {POINT}): number;
  lerp(v: {POINT}, t: number): OfVec2;
  rotate(deg: number): OfVec2;
  /** The direction in degrees, where the x axis is 0. */
  angle(): number;
  set(x: number, y: number): this;
  set(v: {POINT}): this;
  clone(): OfVec2;
  toArray(): [number, number];
  toString(): string;
"""
STATIC_TYPES = f"""
  new(x?: number, y?: number): OfVec2;
  new(v: {POINT}): OfVec2;
  fromAngle(deg: number, len?: number): OfVec2;
"""
PREPARE = {"angle": ["if (!a.length) return Math.atan2(this.y, this.x) * 180 / Math.PI;"]}


def vector_policy(f, cls):
    """Shared with of.Vec3."""
    name, sig = f["name"], f["signature"]
    if f["constant"]:
        return "skip: C++ constant"
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator"):
        return "skip: C++ operator"
    if name == "getPtr" or "*" in sig:
        return "skip: C++ pointer"
    if name in ("set", cls):
        types = [p["type"] for p in f["params"]]
        if types == ["float"]:
            return "skip: one number sets x, as in earlier versions"
        if len(types) == 1 and cls not in types[0]:
            return "skip: any object with x and y works"
        return "JavaScript method"
    if name in ("dot", "length", "lengthSquared", "distance"):
        return "JavaScript method"
    if f["result"] == f"{cls} &":
        return "skip: vectors change only in set(), use the get method"
    return "native method"


def policy(f):
    return vector_policy(f, CLASS)


def render(module, model, enums):
    return values.render(module, model, enums)
