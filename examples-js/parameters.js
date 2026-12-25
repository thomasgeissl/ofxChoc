// Up and down select a parameter, left and right change it. S saves, L loads, R resets.
const radius = new of.Parameter("radius", 120, 10, 300);
const sides = of.Parameter.int("sides", 5, 3, 12);
const filled = new of.Parameter("filled", true);
const settings = new of.ParameterGroup("settings", radius, sides, filled);
const FILE = "parameters-example.json";
let selected = 0;
let message = "";

// Called for every change, also while loading.
settings.addListener(parameter => { message = `${parameter.getName()} is ${parameter}`; });

function setup() {
    of.setBackgroundColor(30);
}

function draw() {
    if (filled.get()) of.fill();
    else of.noFill();
    of.setColor(220, 180, 255);
    of.setCircleResolution(sides.get());
    of.drawCircle(of.getWidth() / 2, of.getHeight() / 2, radius.get());
    of.setColor(255);
    [...settings].forEach((p, i) => of.drawBitmapString(`${i === selected ? ">" : " "} ${p.getName()}: ${p}`, 20, 30 + i * 20));
    of.drawBitmapString(message, 20, 110);
}

function change(parameter, direction) {
    if (parameter.valueType() === "bool") {
        parameter.set(!parameter.get());
        return;
    }
    const step = parameter.valueType() === "int" ? 1 : 5;
    parameter.set(of.clamp(parameter + step * direction, parameter.getMin(), parameter.getMax()));
}

function keyPressed(key) {
    if (key === of.KEY_UP) selected = Math.max(0, selected - 1);
    if (key === of.KEY_DOWN) selected = Math.min(settings.size() - 1, selected + 1);
    if (key === of.KEY_LEFT) change(settings.get(selected), -1);
    if (key === of.KEY_RIGHT) change(settings.get(selected), 1);
    const char = String.fromCharCode(key).toLowerCase();
    if (char === "s") message = of.bufferToFile(FILE, JSON.stringify(of.serialize(settings))) ? "saved" : "cannot save";
    if (char === "l") of.deserialize(JSON.parse(of.stringFromFile(FILE) ?? "{}"), settings);
    if (char === "r") settings.reInit();
}
