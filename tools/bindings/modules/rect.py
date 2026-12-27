"""Value-class adapter for ofRectangle."""
from emitters import values

NAME = "Rect"
HEADER = "types/ofRectangle.h"
CLASS = "ofRectangle"

BODY = """
    constructor(x=0, y=0, w=0, h=0) {
        if (x && typeof x === "object") {
            if (x.width !== undefined) ({x, y, width: w, height: h} = x);
            else if (y && typeof y === "object") [x, y, w, h] = [Math.min(x.x, y.x), Math.min(x.y, y.y), Math.abs(x.x-y.x), Math.abs(x.y-y.y)];
            else [x, y, w, h] = [x.x, x.y, y, w];
        }
        this.x=x; this.y=y; this.width=w; this.height=h;
    }
    get right()      { return this.x + this.width; }
    get bottom()     { return this.y + this.height; }
    get center()     { return new of.Vec2(this.x + this.width*0.5, this.y + this.height*0.5); }
    contains(px, py) { return px>=this.x && px<=this.right && py>=this.y && py<=this.bottom; }
    containsPoint(v) { return this.contains(v.x, v.y); }
    expand(dx, dy=dx) { return new Rect(this.x-dx, this.y-dy, this.width+2*dx, this.height+2*dy); }
    scale(s)         { return new Rect(this.x*s, this.y*s, this.width*s, this.height*s); }
    translate(dx, dy) { return new Rect(this.x+dx, this.y+dy, this.width, this.height); }
    clone()          { return new Rect(this.x, this.y, this.width, this.height); }
    toString()       { return 'Rect('+this.x+','+this.y+','+this.width+'x'+this.height+')'; }
    static fromCenter(cx, cy, w, h) { return new Rect(cx-w*0.5, cy-h*0.5, w, h); }
"""
POINT = "{ x: number; y: number }"
TYPES = f"""
  readonly right: number;
  readonly bottom: number;
  readonly center: OfVec2;
  contains(px: number, py: number): boolean;
  containsPoint(v: {POINT}): boolean;
  /** A new rectangle with a margin on each side. */
  expand(dx: number, dy?: number): OfRect;
  /** A new rectangle with scaled position and size. See scaleInPlace() for the C++ function. */
  scale(s: number): OfRect;
  /** A new, moved rectangle. See translateInPlace() for the C++ function. */
  translate(dx: number, dy: number): OfRect;
  clone(): OfRect;
  toString(): string;
"""
STATIC_TYPES = f"""
  new(x?: number, y?: number, w?: number, h?: number): OfRect;
  new(p: {POINT}, w: number, h: number): OfRect;
  new(rect: {{ x: number; y: number; width: number; height: number }}): OfRect;
  /** Two opposite corners. */
  new(p0: {POINT}, p1: {POINT}): OfRect;
  fromCenter(cx: number, cy: number, w: number, h: number): OfRect;
"""


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator"):
        return "skip: C++ operator"
    # Rectangles have no depth. map() and mapClamp() exist only for glm::vec2.
    if any("glm::vec3" in p["type"] for p in f["params"]) and name != "setPosition":
        return "skip: same as glm::vec2"
    if f["js"] == "constructor":
        return "JavaScript method"
    if name in ("scale", "translate"):
        f["js"] += "InPlace"
    return "native method"


def render(module, model, enums):
    return values.render(module, model, enums)
