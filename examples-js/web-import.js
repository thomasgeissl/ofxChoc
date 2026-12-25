// A physics package from the web. The first start downloads it, later ones work without internet.
// Click to add shapes.
import Matter from "https://esm.sh/matter-js@0.20.0";

const { Bodies, Body, Composite, Engine } = Matter;
const engine = Engine.create();
let floor;
let shapes = [];

function setup() {
    of.setWindowTitle("web import");
    floor = Bodies.rectangle(of.getWidth() / 2, of.getHeight() - 20, of.getWidth() * 0.8, 20, { isStatic: true });
    Composite.add(engine.world, floor);
    for (let i = 0; i < 60; ++i) add(of.getWidth() * of.random(0.3, 0.7), of.random(-600, 100));
}

function add(x, y) {
    const shape = Bodies.polygon(x, y, 3 + shapes.length % 4, of.random(15, 40), { restitution: 0.4 });
    Body.rotate(shape, of.random(0, 6));
    shapes.push(shape);
    Composite.add(engine.world, shape);
}

function update() {
    Engine.update(engine, 1000 / 60);
    for (const shape of shapes.filter(isGone)) Composite.remove(engine.world, shape);
    shapes = shapes.filter(shape => !isGone(shape));
}

function isGone(shape) {
    return shape.position.y > of.getHeight() + 100;
}

function draw() {
    of.background(30);
    of.fill();
    of.setColor(120);
    drawShape(floor);
    for (const shape of shapes) {
        of.setColor(255, 40 + shape.vertices.length * 30, 80);
        drawShape(shape);
    }
}

function drawShape(shape) {
    of.beginShape();
    for (const { x, y } of shape.vertices) of.vertex(x, y);
    of.endShape(true);
}

function mousePressed(x, y) {
    add(x, y);
}
