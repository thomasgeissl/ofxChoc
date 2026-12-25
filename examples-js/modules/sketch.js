// A sketch in several files. Run it with --watch, and edit any of them.
import { Particle } from "./particle.js";
import { perFrame } from "./settings.js";

let particles = [];

function setup() {
    of.setWindowTitle("modules");
}

function update() {
    const x = of.getMouseX() || of.getWidth() / 2, y = of.getMouseY() || of.getHeight() / 2;
    for (let i = 0; i < perFrame; ++i) particles.push(new Particle(x, y));
    for (const particle of particles) particle.update();
    particles = particles.filter(particle => particle.isVisible());
}

function draw() {
    of.background(30);
    for (const particle of particles) particle.draw();
}
