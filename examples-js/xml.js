// Port of xmlSettingsExample: draw with the mouse, and keep the strokes in an XML file.
// Press s to save, l to load and c to clear.
const FILE = "strokes.xml";
const xml = new of.Xml();
let strokes, message;

function start() {
    xml.clear();
    strokes = xml.appendChild("strokes");
}

function load() {
    const loaded = of.File.doesFileExist(FILE) && xml.load(FILE);
    if (loaded) strokes = xml.getChild("strokes") ?? xml.appendChild("strokes");
    message = loaded ? `loaded ${FILE}` : "draw something";
}

function setup() {
    of.setWindowTitle("xml");
    start();
    load();
}

function mousePressed(x, y) {
    const stroke = strokes.appendChild("stroke");
    stroke.setAttribute("hue", of.getFrameNum() % 256);
    addPoint(x, y);
}

function mouseDragged(x, y) {
    addPoint(x, y);
}

function addPoint(x, y) {
    const point = strokes.getLastChild()?.appendChild("point");
    point?.setAttribute("x", x);
    point?.setAttribute("y", y);
}

function keyPressed(key) {
    const name = String.fromCharCode(key);
    if (name === "s") message = xml.save(FILE) ? `saved ${of.toDataPath(FILE, true)}` : "could not save";
    if (name === "l") load();
    if (name === "c") {
        start();
        message = "cleared";
    }
}

function draw() {
    of.background(30);
    of.noFill();
    of.setLineWidth(3);
    for (const stroke of strokes.getChildren("stroke")) {
        of.setColor(of.Color.fromHsb(stroke.getAttribute("hue").getIntValue(), 160, 255));
        of.beginShape();
        for (const point of stroke.getChildren("point"))
            of.vertex(point.getAttribute("x").getFloatValue(), point.getAttribute("y").getFloatValue());
        of.endShape();
    }

    // The last lines of the file
    of.setColor(150);
    const lines = xml.toString("  ").trimEnd().split("\n");
    of.drawBitmapString(lines.slice(-20).join("\n"), of.getWidth() - 260, 30);
    of.setColor(255);
    of.drawBitmapString(`s: save   l: load   c: clear\n${message}`, 20, 30);
}
