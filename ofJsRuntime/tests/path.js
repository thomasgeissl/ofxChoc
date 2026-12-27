// Run with ofJsRuntime -f ofJsRuntime/tests/path.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const near = (a, b) => Math.abs(a - b) < 0.01;
const area = path => path.getOutline().reduce((sum, line) => sum + Math.abs(line.getArea()), 0);
function setup() {
    const P = of.Path;
    const path = new P();
    check(path.moveTo(0, 0).lineTo(100, 0).lineTo({x:100, y:100}).lineTo(0, 100, 0).close() === path, "chaining");
    const [square] = path.getOutline();
    check(square instanceof of.Polyline && square.isClosed() && near(Math.abs(square.getArea()), 10000), "outline");
    check(path.getTessellation() instanceof of.Mesh && path.getTessellation().getNumIndices() === 6, "tessellation");
    square.clear();
    check(path.getOutline()[0].size() === 4, "outline copies");

    // A close without an open subpath must not add a point.
    check(new P().close().getOutline().every(line => line.size() === 0), "close empty path");
    check(path.clone().close().close().getOutline().length === 1, "repeated close");
    check(new P().append(path).append(path).getOutline().length === 2, "append");
    const twice = path.clone();
    for (let i = 0; i < 5; i++) twice.append(twice);
    check(twice.getOutline().length === 32 && path.getOutline().length === 1, "append to itself");

    const shapes = [p => p.triangle(0, 0, 10, 0, 0, 10), p => p.triangle({x:0, y:0}, {x:10, y:0}, {x:0, y:10}),
                    p => p.triangle(0, 0, 1, 10, 0, 1, 0, 10, 1)];
    check(shapes.every(f => near(area(f(new P())), 50)), "triangles");
    const rects = [p => p.rectangle(new of.Rect(1, 2, 5, 10)), p => p.rectangle({x:1, y:2}, 5, 10),
                   p => p.rectangle(1, 2, 5, 10), p => p.rectangle(1, 2, 3, 5, 10),
                   p => p.rectRounded(1, 2, 5, 10, 0), p => p.rectRounded(new of.Rect(1, 2, 5, 10), 0)];
    check(rects.every(f => near(area(f(new P())), 50)), "rectangles");
    const rounded = area(new P().rectRounded(new of.Rect(0, 0, 100, 100), 10, 20, 0, 5));
    check(rounded < 10000 && rounded > 9500, "rounded rectangle");
    check(near(new P().ellipse(50, 60, 20, 40).getOutline()[0].getBoundingBox().height, 40), "ellipse");
    check(near(new P().arc(1, 2, 3, 20, 20, 0, 90).getOutline()[0].getVertex(0).z, 3), "3D arc");
    check(new P().arc({x:0, y:0}, 9, 9, 0, 90, false).getOutline()[0].size() >
          new P().arc({x:0, y:0}, 9, 9, 0, 90, true).getOutline()[0].size(), "arc direction");
    check(new P().setCurveResolution(8).moveTo(0, 0).bezierTo(0, 9, 9, 9, 9, 0).getOutline()[0].size() === 9, "bezier");
    check(new P().moveTo(0, 0).quadBezierTo({x:0, y:0}, {x:5, y:9}, {x:9, y:0}).getOutline()[0].size() === 22, "quadratic");

    const circle = new P().circle(0, 0, 10);
    const coarse = circle.getOutline()[0].size();
    check(circle.setCircleResolution(100).getCircleResolution() === 100 &&
          circle.getOutline()[0].size() > coarse * 3, "resolution refreshes outline");
    const before = circle.getTessellation().getNumVertices();
    check(circle.simplify(1).getTessellation().getNumVertices() < before, "simplify refreshes triangles");

    const ring = new P().rectangle(0, 0, 100, 100).rectangle(25, 25, 50, 50);
    const hollow = ring.getTessellation().getNumIndices();
    check(ring.getWindingMode() === of.POLY_WINDING_ODD, "default winding");
    ring.setPolyWindingMode(of.POLY_WINDING_NONZERO);
    check(ring.getTessellation().getNumIndices() > hollow, "nonzero winding fills the hole");
    check(ring.setStrokeWidth(2).hasOutline() && ring.getOutline().length === 1, "stroke refreshes contour");

    const color = new of.Color(10, 20, 30, 40);
    check(path.setFillColor(color).getFillColor().getHex() === color.getHex() && path.getFillColor().a === 40, "fill color");
    check(path.setStrokeHexColor(0xff8800).getStrokeColor().getHex() === 0xff8800, "stroke color");
    check(path.setColor({r:300, g:0, b:0}).getStrokeColor().r === 255, "saturating color");
    check(path.getUseShapeColor() && !path.setFilled(false).isFilled(), "flags");

    const moved = path.clone().translate({x:10, y:0}).scale(2, 1).rotateDeg(90, {x:0, y:0, z:1});
    check(near(moved.getOutline()[0].getVertex(0).y, 20) && path.getOutline()[0].getVertex(0).y === 0, "transforms");

    let rejected = 0;
    const bad = [() => new P(1), () => path.lineTo("a", 1), () => path.lineTo(NaN, 1), () => path.append({}),
                 () => path.setCurveResolution(0), () => path.setHexColor(-1), () => path.setPolyWindingMode(9),
                 () => path.setFillColor("red"), () => path.rotateDeg(9, {x:0, y:0}), () => path.arc(1, 2, 3)];
    for (const f of bad) try { f(); } catch (e) { if (e instanceof TypeError) rejected++; }
    check(rejected === bad.length, "invalid arguments " + rejected);

    path.destroy();
    let message = "";
    try { path.draw(); } catch (e) { message = e.message; }
    check(message === "Path was destroyed", "destroyed");
}
let frames = 0;
function draw() {
    of.background(0);
    // Temporary paths, outlines and meshes are released every frame.
    for (let i = 0; i < 20; i++) {
        const path = new of.Path().setCircleResolution(2000).circle(100, 100, 50);
        path.setFillColor(of.Color.orange).setStrokeWidth(2).draw();
        path.draw(200, 0);
        path.getOutline()[0].draw();
        path.getTessellation().draw();
    }
    if (++frames < 90) return;
    console.log("PATH PASS");
    of.exit();
}
