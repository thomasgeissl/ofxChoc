// Run with ofJsRuntime -f ofJsRuntime/tests/graphics.js
function check(value, label) {
    if (!value) throw Error(label);
}

const p = new of.Vec2(30, 40);
const q = new of.Vec3(50, 60, 10);
const box = new of.Rect(10, 10, 80, 60);
const orange = new of.Color(240, 120, 10);
let tested = false;
function draw() {
    if (tested) return;
    tested = true;
    of.clear(0);
    of.background(orange);
    const bg = of.getBackgroundColor();
    check(bg instanceof of.Color && Math.abs(bg.r - 240) <= 1, "color round trip");
    of.background(15);
    of.pushStyle();
    of.setColor(orange, 170);
    of.setRectMode(of.RECTMODE_CENTER);
    check(of.getRectMode() === of.RECTMODE_CENTER, "rectangle mode");
    of.enableBlendMode(of.BLENDMODE_ALPHA);
    of.noFill();
    check(of.getFill() === of.OUTLINE, "outline");
    of.fill();
    check(of.getFill() === of.FILLED, "fill");
    of.pushMatrix();
    of.translate(p);
    const matrix = of.getCurrentMatrix(of.MATRIX_MODELVIEW);
    check(matrix.length === 16 && matrix[15] === 1, "matrix readback");
    of.loadMatrix(new Float32Array(matrix));
    of.scale(1);
    of.rotateRad(0.1);
    of.drawCircle(p, 8);
    of.drawCircle(q, 9);
    of.drawCircle(100, 50, 10);
    of.drawRectangle(box);
    of.drawRectRounded(p, 50, 50, 4);
    of.drawLine(p, new of.Vec2(75, 120));
    of.drawLine(q, new of.Vec3(120, 140, 0));
    of.drawTriangle(10, 10, 40, 10, 30, 50);
    of.drawBezier(0, 0, 15, 20, 40, 30, 80, 15);
    of.beginShape();
    of.vertices([p, new of.Vec2(15, 60)]);
    of.vertices([q, new of.Vec3(5, 6, 0)]);
    of.vertex(p);
    of.vertex(30, 70);
    of.vertex(40, 60, 0);
    of.endShape(true);
    of.popMatrix();
    of.popStyle();
    of.pushView();
    of.viewport(box);
    const viewport = of.getCurrentViewport();
    check(viewport instanceof of.Rect && viewport.width === 80, "viewport");
    of.popView();
    of.drawBitmapString("Graphics", 10, 20);
    of.drawBitmapStringHighlight("OK", p, orange);
    for (const bad of [() => of.drawCircle({}, 10), () => of.setRectMode(100), () => of.drawLine(1), () => of.loadMatrix([1, 2])]) {
        let rejected = false;
        try { bad(); } catch (e) { rejected = e instanceof TypeError; }
        check(rejected, "expected TypeError");
    }
    // Functions that check their arguments in C++
    const error = (f, ...args) => { try { f(...args); } catch (e) { return `${e.name}: ${e.message}`; } return ""; };
    const invalid = "TypeError: Invalid arguments for of.";
    check(error(of.setColor, { r: 1, g: 2, b: 3, a: null }) === "" && error(of.setColor, { r: 1, g: 2, b: 256 }) === invalid + "setColor", "colors");
    check(error(of.setColor, 1, 2, 2147483648) === invalid + "setColor" && error(of.setColor, "1") === invalid + "setColor", "integers");
    check(error(of.drawCircle, NaN, 1, 1) === invalid + "drawCircle" && error(of.drawCircle, { x: 1, y: 2, z: null }, 1) === invalid + "drawCircle", "points");
    check(error(of.drawCircle, { x: 1, get y() { throw RangeError("getter"); } }, 1) === "RangeError: getter", "getter");
    check(error(of.setRectMode, 7) === invalid + "setRectMode" && error(of.drawBitmapString, Symbol(), 1, 1) === invalid + "drawBitmapString", "other types");
    check(error(of.translate, 1, 2, undefined) === "" && error(of.rotateDeg, 9, 1) === "" && error(of.rotateDeg, 9, 1, "0") === invalid + "rotateDeg", "optional arguments");
    console.log("GRAPHICS PASS");
}
