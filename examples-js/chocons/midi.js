// Shows received MIDI messages, and plays notes with the mouse.
//
//   ./ofJsRuntime -f ../examples-js/chocons/midi.js
//
// Requires: chocons/ofxMidiBindings.dylib next to this script (see examples-js/README.md)
//
// Controls:
//   0 to 9        open this input
//   mouse button  play a note, x is the pitch and y the velocity

const midi = ofx.midi;
const input = new midi.In();
const output = new midi.Out();
const names = Object.fromEntries(Object.entries(midi).filter(([, value]) => typeof value === "number").map(([name, value]) => [value, name]));
const lines = [];
let ports = [], note = null;

function setup() {
    of.setWindowTitle("MIDI");
    if (input.getPortList().length) input.openPort(0);
    // Other programs see this port. Windows has no virtual ports, so use the first device there.
    if (!output.openVirtualPort("ofJsRuntime") && output.getPortList().length) output.openPort(0);
}

function update() {
    if (of.getFrameNum() % 60 === 0) ports = input.getPortList(); // devices can come and go
    while (input.hasWaitingMessages()) {
        const m = input.getNextMessage();
        lines.unshift(`${names[m.status]}  channel ${m.channel}  bytes ${m.bytes.join(" ")}`);
        lines.length = Math.min(lines.length, 30);
    }
}

function draw() {
    of.background(30);
    of.setColor(255);
    of.drawBitmapString("inputs:", 10, 20);
    ports.forEach((name, i) => of.drawBitmapString(`${i === input.getPort() ? ">" : " "} ${i} ${name}`, 10, 40 + 15 * i));
    if (!ports.length) of.drawBitmapString("  none", 10, 40);
    lines.forEach((line, i) => of.drawBitmapString(line, of.getWidth() / 2, 20 + 15 * i));
    of.drawBitmapString(output.isOpen() ? "click to play on " + output.getName() : "no output", 10, of.getHeight() - 20);
    if (note !== null) of.drawCircle(of.getMouseX(), of.getMouseY(), 20);
}

function stopNote() {
    if (note !== null) output.sendNoteOff(1, note);
    note = null;
}

function mousePressed(x, y) {
    stopNote();
    note = Math.round(of.map(x, 0, of.getWidth(), 36, 96, true));
    output.sendNoteOn(1, note, Math.round(of.map(y, 0, of.getHeight(), 127, 1, true)));
}

function mouseReleased() {
    stopNote();
}

function keyPressed(key) {
    const index = key - "0".charCodeAt(0);
    if (index >= 0 && index < input.getPortList().length) input.openPort(index);
}

function exit() {
    stopNote();
}
