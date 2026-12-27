// Run with ofJsRuntime -f ofJsRuntime/tests/polyline.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const near = (a, b) => Math.abs(a - b) < 0.01;
function setup() {
    const P = of.Polyline;
    const square = new P([{x:0, y:0}, new of.Vec2(100, 0), new of.Vec3(100, 100, 0), {x:0, y:100}]);
    check(square.size() === 4 && !square.isClosed(), "constructor");
    check(near(square.getPerimeter(), 300) && near(square.close().getPerimeter(), 400), "perimeter");
    check(near(Math.abs(square.getArea()), 10000) && near(square.getCentroid2D().x, 50), "area");
    check(square.inside(50, 50) && !square.inside({x:150, y:50}), "inside");
    check(square.getBoundingBox() instanceof of.Rect && square.getBoundingBox().width === 100, "bounds");
    check(near(square.getPointAtPercent(0.25).x, 100), "point at percent");
    check(square.getClosestPoint({x:50, y:-20}).y === 0, "closest point");
    check(near(square.getIndexAtLength(150), 1.5) && near(square.getLengthAtIndexInterpolated(1.5), 150), "lengths");
    check(near(Math.abs(square.getDegreesAtIndex(1)), 90), "corner angle");
    check(square.getTangentAtIndex(1) instanceof of.Vec3 && square.getWrappedIndex(5) === 1, "tangent");

    const line = new P();
    check(line.getVertices().length === 0 && !line.inside(1, 1) && line.getPerimeter() === 0, "empty");
    check(line.lineTo(1, 2) === line && line.addVertex(3, 4, 5).addVertex({x:6, y:7}).size() === 3, "chaining");
    check(line.addVertices([]).addVertices([{x:8, y:9}]).size() === 4, "add vertices");
    line.insertVertex({x:0, y:0}, 0).insertVertex(9, 9, 9, 5).removeVertex(1);
    check([...line].map(p => p.x).join() === "0,3,6,8,9", "insert and remove");
    check(line.setVertex(0, {x:-1, y:0}).getVertex(0).x === -1 && line.getVertices()[1].z === 5, "vertex access");
    check(line.resize(2).size() === 2 && line.clear().size() === 0, "resize");

    check(new P([{x:0, y:0}]).bezierTo(0, 50, 50, 100, 100, 100, 10).size() === 11, "bezier");
    check(new P().quadBezierTo({x:0, y:0}, {x:5, y:9}, {x:9, y:0}, 8).size() === 9, "quadratic");
    const curve = new P();
    for (let i = 0; i < 5; i++) curve.curveTo(i * 10, i % 2 * 10);
    check(curve.size() === 40, "curve state persists between calls");

    const circle = new P().arc(50, 60, 20, 20, 0, 360, 40);
    check(near(circle.getBoundingBox().y, 40) && near(circle.getVertex(0).x, 70), "seven argument arc");
    check(new P().arc(1, 2, 3, 20, 20, 0, 90, 40).getVertex(0).z === 3, "3D arc");
    check(new P().arc({x:0, y:0}, 10, 10, 0, 90, false).size() >
          new P().arcNegative({x:0, y:0}, 10, 10, 90, 0).size(), "arc direction");

    const moved = square.clone().translate({x:10, y:0}).scale(2, 1);
    check(moved.getVertex(0).x === 20 && square.getVertex(0).x === 0 && moved.isClosed(), "clone");
    check(near(square.clone().rotateDeg(90, {x:0, y:0, z:1}).getVertex(1).y, 100), "rotation");
    check(square.getSmoothed(2) instanceof P && square.getSmoothed(2, 0.5) !== square, "smoothed");
    const xy = l => l.getVertices().map(p => `${p.x},${p.y}`).join(" ");
    const flat = new P([{x:0, y:0}, {x:40, y:0}, {x:40, y:0}, {x:100, y:0}]);
    check(square.getResampledBySpacing(10).size() === 40 && square.getResampledBySpacing(10).isClosed(), "closed spacing");
    check(xy(flat.getResampledBySpacing(25)) === "0,0 25,0 50,0 75,0 100,0", "even spacing");
    check(xy(flat.getResampledBySpacing(30)) === "0,0 30,0 60,0 90,0 100,0", "uneven spacing");
    check(xy(flat.getResampledBySpacing(500)) === "0,0 100,0" && xy(flat.getResampledBySpacing(0)) === xy(flat), "spacing limits");
    check(xy(flat.getResampledByCount(5)) === "0,0 25,0 50,0 75,0 100,0" && xy(flat.getResampledByCount(1)) === "0,0 100,0", "count");
    check(xy(square.getResampledByCount(4)) === xy(square) && square.getResampledByCount(4).isClosed(), "closed count");
    const ellipse = new P().arc({x:9, y:9}, 70, 30, 0, 200);
    for (const closed of [false, true]) for (const n of [2, 3, 7, 100, 1001, 100000])
        check(ellipse.setClosed(closed).getResampledByCount(n).size() === n, `count ${n} ${closed}`);
    check(new P().getResampledByCount(5).size() === 0 && xy(new P([{x:3, y:4}]).getResampledBySpacing(5)) === "3,4", "no length");
    const dense = new P([{x:0, y:0}, {x:50, y:0}, {x:100, y:0}]);
    check(near(dense.getLengthAtIndex(1), 50) && dense.simplify().size() === 2 &&
          near(dense.getLengthAtIndex(1), 100), "simplify refreshes lengths");
    check(dense.hasChanged() && !dense.hasChanged(), "change flag");
    check(dense.setRightVector().getRightVector().z === -1, "right vector");
    check(P.fromRectangle(new of.Rect(1, 2, 3, 4)).isClosed(), "rectangle");
    check(of.insidePoly(1, 1, [{x:0, y:0}, {x:3, y:0}, {x:0, y:3}]), "insidePoly");

    let rejected = 0;
    const bad = [() => new P([{x:1}]), () => new P(3), () => line.addVertex("a", 1), () => line.addVertex(NaN, 1),
                 () => square.getResampledBySpacing(-1), () => square.getResampledBySpacing(1e-9),
                 () => square.insertVertex({x:0, y:0}, 9), () => square.getVertex(4), () => square.getVertex(-1),
                 () => square.setVertex(4, {x:0, y:0}), () => square.rotateDeg(9, {x:0, y:0}),
                 () => square.quadBezierTo(1, 1, 2, 2, 3, 3, 0)];
    for (const f of bad) try { f(); } catch (e) { if (e instanceof TypeError) rejected++; }
    check(rejected === bad.length, "invalid arguments " + rejected);

    const gone = square.clone();
    gone.destroy();
    let message = "";
    try { gone.size(); } catch (e) { message = e.message; }
    check(message === "Polyline was destroyed", "destroyed");
    // C++ calls these getters while it reads the arguments.
    const error = f => { try { f(); } catch (e) { return e.message; } return ""; };
    const brief = square.clone();
    check(error(() => brief.addVertex({ get x() { brief.destroy(); return 1; }, y: 2 })) === "Polyline was destroyed", "destroyed by getter");
    check(error(() => square.lineTo({ get x() { throw new Error("mine"); }, y: 2 })) === "mine", "throwing getter");
    check(error(() => P.prototype.size.call({})) === "Expected a Polyline object", "wrong object");
    // The length of this line does not fit into a float.
    const far = new P([{x:0, y:0}, {x:1e30, y:0}]);
    check(error(() => far.getResampledByCount(5)).includes("too far apart") && error(() => far.getResampledBySpacing(1e29)), "infinite length");
    check(new P([{x:0, y:0}, {x:1e18, y:0}]).getResampledByCount(5).size() === 5, "long line");
    square.flagHasChanged().hasChanged();
    square.getVertex(0);
    square.getVertices();
    check(!square.hasChanged(), "reading changes nothing");
    class Loop extends P { constructor(points) { super(points); this.close(); } }
    check(new Loop([{x:0, y:0}, {x:3, y:4}]).getPerimeter() === 10, "subclass");
}
let frames = 0;
function draw() {
    of.background(0);
    // Each result owns 100k vertices. Without release this would exceed 20 GB.
    const line = new of.Polyline([{x:0, y:0}, {x:100, y:100}]);
    for (let i = 0; i < 200; i++) line.clone().resize(100000);
    of.setColor(255);
    line.getSmoothed(1).draw();
    if (++frames < 90) return;
    console.log("POLYLINE PASS");
    of.exit();
}
