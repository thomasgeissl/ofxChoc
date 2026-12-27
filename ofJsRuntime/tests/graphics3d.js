// Run with ofJsRuntime -f ofJsRuntime/tests/graphics3d.js
function check(value, label) {
    if (!value) throw Error(label);
}

function setup() {
    of.setPlaneResolution(4, 5);
    const plane = of.getPlaneResolution();
    check(plane instanceof of.Vec2 && plane.x === 4 && plane.y === 5, "plane resolution");
    of.setSphereResolution(12);
    check(of.getSphereResolution() === 12, "sphere resolution");
    of.setIcoSphereResolution(1);
    check(of.getIcoSphereResolution() === 1, "icosphere resolution");
    of.setCylinderResolution(12, 3);
    check(of.getCylinderResolution().z === 2, "default cap segments");
    of.setConeResolution(12, 3, 4);
    check(of.getConeResolution().z === 4, "cone cap segments");
    of.setBoxResolution(2);
    of.setBoxResolution(2, 3, 4);
    const box = of.getBoxResolution();
    check(box instanceof of.Vec3 && box.x === 2 && box.y === 3 && box.z === 4, "box resolution");
    for (const bad of [() => of.drawBox({}, 10), () => of.drawGrid(10, -1),
                       () => of.setSphereResolution(1.5)]) {
        let rejected = false;
        try { bad(); } catch (e) { rejected = e instanceof TypeError || e instanceof RangeError; }
        check(rejected, "invalid input");
    }
}

let tested = false;
function draw() {
    if (tested) return;
    tested = true;
    const p = new of.Vec3(200, 200, 0);
    of.drawBox(20);
    of.drawBox(20, 30, 40);
    of.drawBox(p, 20, 30, 40);
    of.drawBox(p, 20);
    of.drawBox(10, 20, 30, 40);
    of.drawBox(10, 20, 30, 40, 50, 60);
    for (const drawBall of [of.drawSphere, of.drawIcoSphere]) {
        drawBall(10);
        drawBall(p, 10);
        drawBall(50, 60, 10);
        drawBall(50, 60, 0, 10);
    }
    for (const drawSolid of [of.drawPlane, of.drawCone, of.drawCylinder]) {
        drawSolid(10, 20);
        drawSolid(p, 10, 20);
        drawSolid(50, 60, 10, 20);
        drawSolid(50, 60, 0, 10, 20);
    }
    of.drawAxis(50);
    of.drawGrid();
    of.drawGridPlane(10, 4, true);
    of.drawArrow(p, new of.Vec3(250, 300, 10));
    of.drawRotationAxes(50, 2, 32);
    console.log("GRAPHICS 3D PASS");
}
