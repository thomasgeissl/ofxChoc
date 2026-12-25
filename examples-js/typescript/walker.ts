export type Field = (x: number, y: number) => number;

export class Walker {
    private x = 0;
    private y = 0;
    private lastX = 0;
    private lastY = 0;
    private life = 0;
    private direction = 0;

    update(field: Field): void {
        if (--this.life < 0) this.restart();
        this.direction = field(this.x / 400, this.y / 400);
        this.lastX = this.x;
        this.lastY = this.y;
        this.x += Math.cos(this.direction * Math.PI) * 2;
        this.y += Math.sin(this.direction * Math.PI) * 2;
    }

    draw(): void {
        of.setColor(130 + this.direction * 120, 150, 255 - this.direction * 80, 150);
        of.drawLine(this.lastX, this.lastY, this.x, this.y);
    }

    private restart(): void {
        this.x = of.random(of.getWidth());
        this.y = of.random(of.getHeight());
        this.life = of.random(50, 300);
    }
}
