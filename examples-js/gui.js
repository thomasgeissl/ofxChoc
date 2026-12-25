// Change the shape with the panel. The two icons in its header load and save the values.
const radius = new of.Parameter("radius", 150, 10, 300);
const sides = of.Parameter.int("sides", 5, 3, 12);
const filled = new of.Parameter("filled", true);
const color = new of.Parameter("color", new of.Color(220, 180, 255));
const position = new of.Parameter("position", new of.Vec2(0.5, 0.5));
const title = new of.Parameter("title", "Hello");
const randomize = new of.Parameter("random color");
const settings = new of.ParameterGroup("shape", radius, sides, filled, color, position, title, randomize);
const status = new of.Parameter("fps", "");

let panel;

function setup() {
    of.setBackgroundColor(30);
    panel = new ofx.Panel(settings, "gui-example.json", 20, 20);
    panel.getControl("radius").setFillColor(new of.Color(90, 120, 200));
    // The panel also adds it to the group, but it should not be saved.
    status.setSerializable(false);
    panel.addLabel(status);
}

randomize.addListener(() => color.set(new of.Color(of.random(80, 255), of.random(80, 255), of.random(80, 255))));

function draw() {
    const x = position.get().x * of.getWidth(), y = position.get().y * of.getHeight();
    if (filled.get()) of.fill();
    else of.noFill();
    of.setColor(color.get());
    of.setCircleResolution(sides.get());
    of.drawCircle(x, y, radius.get());
    of.setColor(255);
    of.drawBitmapString(title.get(), x - radius.get(), y + radius.get() + 20);

    of.fill();
    status.set(of.getFrameRate().toFixed(0));
    panel.draw();
}
