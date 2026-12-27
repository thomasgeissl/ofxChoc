// Draw with the mouse. S saves the drawing to the data folder, a click on a name loads it.
const folder = new of.Directory("drawings").allowExt("json");
let lines = [];

function setup() {
    of.setBackgroundColor(30);
    list();
}

function list() {
    if (!folder.exists()) return;
    folder.listDir();
    folder.sort();
}

function draw() {
    of.setColor(220, 180, 255);
    for (const line of lines) new of.Polyline(line).draw();
    of.setColor(255);
    of.drawBitmapString("Draw   S to save   C to clear", 20, 30);
    for (let i = 0; i < folder.size(); ++i) of.drawBitmapString(folder.getName(i), 20, 60 + i * 20);
}

function mousePressed(x, y) {
    const row = Math.round((y - 56) / 20);
    if (x < 160 && row >= 0 && row < folder.size()) lines = JSON.parse(folder.getFile(row, of.File.ReadOnly).readString());
    else lines.push([{ x, y }]);
}

function mouseDragged(x, y) {
    lines[lines.length - 1]?.push({ x, y });
}

function keyPressed(key) {
    const char = String.fromCharCode(key).toLowerCase();
    if (char === "c") lines = [];
    if (char === "s") {
        of.bufferToFile(`drawings/${of.getTimestampString("%Y-%m-%d-%H-%M-%S")}.json`, JSON.stringify(lines));
        list();
    }
}
