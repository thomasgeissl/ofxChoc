// A TypeScript sketch with a package from npm. Run "npm install" in this folder first.
import { createNoise3D } from "simplex-noise";
import { Walker } from "./walker";

const noise = createNoise3D();
const walkers: Walker[] = [];

function setup(): void {
    of.setWindowTitle("typescript");
    of.setBackgroundAuto(false);
    of.background(20);
    of.enableAlphaBlending();
    for (let i = 0; i < 2000; ++i) walkers.push(new Walker());
}

function update(): void {
    const time = of.getElapsedTimef() * 0.05;
    for (const walker of walkers) walker.update((x, y) => noise(x, y, time));
}

function draw(): void {
    of.setColor(20, 20, 20, 8);
    of.drawRectangle(0, 0, of.getWidth(), of.getHeight());
    for (const walker of walkers) walker.draw();
}
