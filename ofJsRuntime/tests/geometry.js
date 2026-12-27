// Run with ofJsRuntime -f ofJsRuntime/tests/geometry.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const close = (a, b) => Math.abs(a - b) < 1e-4;
const V2 = of.Vec2, V3 = of.Vec3, R = of.Rect;
const is = (v, ...n) => (v instanceof R ? [v.x, v.y, v.width, v.height] : v.toArray()).every((x, i) => close(x, n[i])) && (v instanceof R || v.toArray().length === n.length);
const rejects = calls => { for (const f of calls) check(message(f).startsWith("Invalid"), "accepted " + f); };

function vectors() {
    // Earlier methods return new vectors with double precision.
    const a = new V2(3, 4), b = new V3(1, 2, 2);
    check(is(new V2(), 0, 0) && is(new V2(5), 5, 0) && is(new V2(b), 1, 2) && is(new V3(5), 5, 0, 0) && is(new V3(a), 3, 4, 0) && is(new V3(b), 1, 2, 2), "constructors");
    check(new V2(0.1, 0.2).add({ x: 0.2, y: 0 }).x === 0.1 + 0.2 && is(a.sub(a), 0, 0) && is(a.mul(2), 6, 8) && is(a.div(2), 1.5, 2) && a.dot({ x: 1, y: 2 }) === 11, "2D arithmetic");
    check(a.length() === 5 && a.lengthSquared() === 25 && is(a.normalize(), 0.6, 0.8) && is(new V2().normalize(), 0, 0) && a.distance({ x: 0, y: 0 }) === 5 && is(a.lerp({ x: 5, y: 4 }, 0.5), 4, 4), "2D length");
    check(is(new V2(1, 0).rotate(90), 0, 1) && close(new V2(0, 2).angle(), 90) && is(V2.fromAngle(180, 2), -2, 0) && is(a, 3, 4), "2D rotation");
    check(is(b.add(b), 2, 4, 4) && is(b.sub(b), 0, 0, 0) && is(b.mul(2), 2, 4, 4) && is(b.div(2), 0.5, 1, 1) && b.dot(b) === 9 && b.length() === 3 && b.lengthSquared() === 9, "3D arithmetic");
    check(is(new V3(1, 0, 0).cross(new V3(0, 1, 0)), 0, 0, 1) && is(b.normalize(), 1 / 3, 2 / 3, 2 / 3) && b.distance(new V3()) === 3 && is(b.lerp(new V3(), 0.5), 0.5, 1, 1) && is(b.xy(), 1, 2) && is(b, 1, 2, 2), "3D products");
    const c = a.clone(), d = b.clone();
    check(c.set(7, 8) === c && is(c, 7, 8) && is(c.set(b), 1, 2) && is(d.set(1, 2, 3), 1, 2, 3) && is(d.set(a), 3, 4, 0) && is(d.set(1, 2), 1, 2, 0) && is(a, 3, 4), "set and clone");
    check(`${a} ${b}` === "Vec2(3, 4) Vec3(1, 2, 2)", "text");

    check(is(V2.zero(), 0, 0) && is(V2.one(), 1, 1) && is(V3.zero(), 0, 0, 0) && is(V3.one(), 1, 1, 1), "static vectors");
    check(is(a.getScaled(10), 6, 8) && is(a.getLimited(1), 0.6, 0.8) && is(a.getLimited(9), 3, 4) && is(a.getNormalized(), 0.6, 0.8) && is(a.getMiddle({ x: 5, y: 0 }), 4, 2) && is(a.getInterpolated({ x: 5, y: 4 }, 0.5), 4, 4), "2D get");
    check(is(new V2(1, 0).getRotated(90), 0, 1) && is(new V2(2, 0).getRotated(90, new V2(1, 0)), 1, 1) && is(new V2(1, 0).getRotatedRad(Math.PI), -1, 0) && is(a.getPerpendicular(), -0.8, 0.6), "2D get rotated");
    check(is(new V2(1, 2).getMapped(new V2(10, 10), new V2(0, 1), new V2(1, 0)), 12, 11) && a.squareDistance(new V2()) === 25 && a instanceof V2 && a.getScaled(1) instanceof V2, "2D mapped");
    check(close(new V2(1, 0).angle(new V2(0, -1)), -90) && close(new V2(1, 0).angleRad(new V2(0, 1)), Math.PI / 2) && a.match(new V2(3.00001, 4)) && !a.match(new V2(3.1, 4)) && a.match(new V2(3.1, 4), 0.2), "2D angle");
    check(a.isAligned(new V2(6, 8)) && !a.align(new V2(4, 3)) && a.align(new V2(4, 3), 45) && a.isAlignedRad(a) && a.alignRad(a), "2D aligned");
    check(is(b.getScaled(6), 2, 4, 4) && is(b.getLimited(1.5), 0.5, 1, 1) && is(b.getCrossed(b), 0, 0, 0) && is(new V3(2, 0, 0).getPerpendicular(new V3(0, 2, 0)), 0, 0, 1) && is(b.getMiddle(new V3()), 0.5, 1, 1), "3D get");
    const x = new V3(1, 0, 0), z = { x: 0, y: 0, z: 1 };
    check(is(x.getRotated(90, z), 0, 1, 0) && is(x.getRotated(0, 0, 90), 0, 1, 0) && is(x.getRotated(180, new V3(2, 0, 0), z), 3, 0, 0) && is(x.getRotatedRad(Math.PI, z), -1, 0, 0) && is(x.getMapped(z, z, z, z), 0, 0, 2), "3D get rotated");
    check(close(x.angle(z), 90) && close(x.angleRad(z), Math.PI / 2) && close(x.angle(x.mul(-1)), 180) && x.angle(new V3()) === 90, "3D angle");
    for (let i = 1; i < 500; i++) { // the native angle is NaN for some of them
        const v = new V3(Math.sin(i), Math.cos(i * 3), Math.sin(i * 7) * i), w = v.mul(i);
        check(close(v.angle(w), 0) && v.isAligned(w) && v.align(w) && v.isAlignedRad(w) && v.alignRad(w), "parallel vectors " + i);
    }
    rejects([() => a.getScaled(), () => a.getScaled("a"), () => a.getRotated(1, 2), () => a.angle({ x: 1 }), () => a.match(new R()), () => b.getRotated(1), () => b.getRotated(1, 2), () => b.getCrossed(1), () => V2.zero(1), () => b.getMiddle({ x: NaN, y: 1, z: 1 })]);
}

function rectangles() {
    const r = new R(10, 20, 30, 40);
    check(is(new R(), 0, 0, 0, 0) && is(new R(r), 10, 20, 30, 40) && is(new R({ x: 1, y: 2 }, 3, 4), 1, 2, 3, 4) && is(new R(new V2(5, 6), new V2(1, 2)), 1, 2, 4, 4) && is(R.fromCenter(0, 0, 2, 4), -1, -2, 2, 4), "constructors");
    check(r.right === 40 && r.bottom === 60 && is(r.center, 25, 40) && r.contains(40, 60) && !r.contains(41, 60) && r.containsPoint(r.center), "earlier queries");
    check(is(r.expand(1), 9, 19, 32, 42) && is(r.expand(1, 2), 9, 18, 32, 44) && is(r.scale(2), 20, 40, 60, 80) && is(r.translate(1, 2), 11, 22, 30, 40) && is(r.clone(), 10, 20, 30, 40) && is(r, 10, 20, 30, 40) && `${r}` === "Rect(10,20,30x40)", "earlier methods");

    const m = new R();
    check(m.set(1, 2, 3, 4) === m && is(m, 1, 2, 3, 4) && is(m.set(r), 10, 20, 30, 40) && is(m.set({ x: 1, y: 2 }, 3, 4), 1, 2, 3, 4) && is(m.set({ x: 5, y: 5 }, { x: 1, y: 2 }), 1, 2, 4, 3), "set");
    check(is(m.setX(5).setY(6).setWidth(7).setHeight(8), 5, 6, 7, 8) && is(m.setPosition(1, 2).setSize(3, 4), 1, 2, 3, 4) && is(m.setPosition(new V2(7, 8)), 7, 8, 3, 4), "setters");
    check(is(m.setFromCenter(0, 0, 4, 6), -2, -3, 4, 6) && is(m.setFromCenter(new V3(1, 1, 1), 2, 2), 0, 0, 2, 2), "set from center");
    check(is(m.translateInPlace(1, 2), 1, 2, 2, 2) && is(m.translateInPlace({ x: 1, y: 1 }).translateX(-2).translateY(-3), 0, 0, 2, 2), "translate");
    check(is(m.scaleInPlace(2), 0, 0, 4, 4) && is(m.scaleInPlace(1, 2), 0, 0, 4, 8) && is(m.scaleInPlace({ x: 1, y: 0.5 }).scaleWidth(2).scaleHeight(1), 0, 0, 8, 4), "scale");
    check(is(m.scaleFromCenter(0.5), 2, 1, 4, 2) && is(m.scaleFromCenter(2, 1), 0, 1, 8, 2) && is(m.scaleFromCenter({ x: 0.5, y: 1 }), 2, 1, 4, 2), "scale from center");

    const box = new R(0, 0, 100, 50), make = () => new R(5, 5, 10, 10);
    check(is(make().scaleTo(box), 25, 0, 50, 50) && is(make().scaleTo(box, of.SCALEMODE_FIT), 25, 0, 50, 50) && is(make().scaleTo(box, of.SCALEMODE_FILL), 0, -25, 100, 100) &&
          is(make().scaleTo(box, of.SCALEMODE_CENTER), 45, 20, 10, 10) && is(make().scaleTo(box, of.SCALEMODE_STRETCH_TO_FILL), 0, 0, 100, 50), "scale modes");
    check(is(make().scaleTo(box, of.ASPECT_RATIO_KEEP), 25, 0, 50, 50) && is(make().scaleTo(box, of.ASPECT_RATIO_KEEP, of.ALIGN_HORZ_LEFT), 0, 0, 50, 50) && is(make().scaleTo(box, of.ASPECT_RATIO_KEEP_BY_EXPANDING, "right", "top"), 0, 0, 100, 100) &&
          is(make().scaleTo(box, of.ASPECT_RATIO_KEEP, "right", "top", "left", "top"), 100, 0, 50, 50), "aspect ratio modes");
    check(is(make().alignTo(box), 45, 20, 10, 10) && is(make().alignTo(box, of.ALIGN_HORZ_RIGHT, of.ALIGN_VERT_BOTTOM), 90, 40, 10, 10) && is(make().alignTo(box, "right", "top", "left", "bottom"), 100, -10, 10, 10) &&
          is(make().alignTo({ x: 0, y: 0 }), -5, -5, 10, 10) && is(make().alignTo({ x: 0, y: 0 }, "left", "top"), 0, 0, 10, 10) && is(make().alignTo(box, "ignore", "top"), 5, 0, 10, 10), "align");
    check(is(make().alignToHorz(50), 45, 5, 10, 10) && is(make().alignToHorz(box, "left"), 0, 5, 10, 10) && is(make().alignToHorz(box, "right", "left"), 100, 5, 10, 10) &&
          is(make().alignToVert(50, "top"), 5, 50, 10, 10) && is(make().alignToVert(box), 5, 20, 10, 10) && is(make().alignToVert(box, "bottom", "top"), 5, 50, 10, 10), "align one axis");

    check(r.inside(10, 20) && r.inside({ x: 40, y: 60 }) && !r.inside(9, 20) && r.inside(new R(15, 25, 5, 5)) && !r.inside(new R(15, 25, 50, 5)) && r.inside({ x: 11, y: 21 }, { x: 12, y: 22 }) && !r.inside({ x: 11, y: 21 }, { x: 0, y: 0 }), "inside");
    check(r.intersects(new R(0, 0, 11, 21)) && !r.intersects(new R(0, 0, 10, 20)) && r.intersects({ x: 0, y: 30 }, { x: 100, y: 30 }) && !r.intersects({ x: 0, y: 0 }, { x: 100, y: 0 }), "intersects");
    check(is(new R(0, 0, 1, 1).growToInclude(5, 6), 0, 0, 5, 6) && is(new R(0, 0, 1, 1).growToInclude({ x: -1, y: 0 }), -1, 0, 2, 1) && is(new R(0, 0, 1, 1).growToInclude(r), 0, 0, 40, 60) && is(new R(0, 0, 1, 1).growToInclude({ x: 2, y: 2 }, { x: 3, y: 0 }), 0, 0, 3, 2), "grow");
    check(is(r.getIntersection(new R(0, 0, 20, 30)), 10, 20, 10, 10) && is(r.getIntersection(new R()), 0, 0, 0, 0) && is(r.getUnion(new R()), 0, 0, 40, 60) && is(r, 10, 20, 30, 40), "intersection and union");
    const n = new R(10, 10, -5, -4);
    check(!n.isStandardized() && is(n.getStandardized(), 5, 6, 5, 4) && n.inside(7, 7) && n.getLeft() === 5 && is(n, 10, 10, -5, -4) && is(n.standardize(), 5, 6, 5, 4) && n.isStandardized(), "negative size");
    check(r.getArea() === 1200 && r.getPerimeter() === 140 && r.getAspectRatio() === 0.75 && !r.isEmpty() && new R(1, 1).isEmpty() && !new R(1, 1).isZero() && new R().isZero(), "measures");
    check(is(r.getMin(), 10, 20, 0) && is(r.getMax(), 40, 60, 0) && r.getMinX() === 10 && r.getMaxX() === 40 && r.getMinY() === 20 && r.getMaxY() === 60 && r.getRight() === 40 && r.getTop() === 20 && r.getBottom() === 60, "bounds");
    check(is(r.getTopLeft(), 10, 20, 0) && is(r.getTopRight(), 40, 20, 0) && is(r.getBottomLeft(), 10, 60, 0) && is(r.getBottomRight(), 40, 60, 0) && r.getHorzAnchor("center") === 25 && r.getVertAnchor(of.ALIGN_VERT_BOTTOM) === 60, "corners");
    check(is(r.getPosition(), 10, 20, 0) && is(r.getCenter(), 25, 40, 0) && r.getX() === 10 && r.getY() === 20 && r.getWidth() === 30 && r.getHeight() === 40 && is(r.getSize(), 30, 40), "getters");
    check(is(r.map({ x: 0.5, y: 2 }), 25, 100) && r.map({ x: 0, y: 0 }) instanceof V2 && is(r.map(new R(0, 0, 0.5, 0.5)), 10, 20, 15, 20) && is(r.mapClamp({ x: 0.5, y: 2 }), 25, 60) && is(r.mapClamp(new R(0, 0, 2, 0.5)), 10, 20, 30, 20), "map");
    rejects([() => r.set(), () => r.set(1), () => r.set(1, 2, 3), () => r.setX("a"), () => r.setSize(1), () => r.scaleTo(), () => r.scaleTo(box, 1), () => r.scaleTo(box, "fits"), () => r.scaleTo(box, "fit", "left"), () => r.scaleTo(box, "toString"),
             () => r.alignTo(box, "top"), () => r.alignToHorz(NaN), () => r.inside(NaN, 1), () => r.inside({ x: 1 }), () => r.getHorzAnchor(), () => r.isZero(1), () => r.getUnion({ x: 1, y: 2 })]);
    check(is(r, 10, 20, 30, 40), "unchanged after errors");
}

function setup() {
    vectors();
    rectangles();
    console.log("GEOMETRY PASS");
    of.exit();
}
