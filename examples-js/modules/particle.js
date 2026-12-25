import { gravity, size } from "./settings.js";

export class Particle {
    constructor(x, y) {
        this.position = new of.Vec2(x, y);
        this.velocity = new of.Vec2(of.random(-3, 3), of.random(-9, -3));
        this.color = of.Color.fromHsb(of.random(255), 160, 255);
    }

    update() {
        this.velocity.y += gravity;
        this.position = this.position.add(this.velocity);
    }

    isVisible() {
        return this.position.y < of.getHeight() + size;
    }

    draw() {
        of.setColor(this.color);
        of.drawCircle(this.position.x, this.position.y, size);
    }
}
