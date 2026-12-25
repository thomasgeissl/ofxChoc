// Run with python3 ofJsRuntime/tests/serial_port.py /path/to/ofJsRuntime
// The Python script sets PORT to a virtual port that returns everything it receives.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const S = of.Serial, s = new S(), port = globalThis.PORT;

function closed(label) {
    check(!s.isInitialized() && s.available() === of.SERIAL_ERROR && s.readByte() === of.SERIAL_ERROR && s.readBytes().length === 0 && s.readString() === "" && s.readLine() === null, label + " read");
    check(s.writeByte(1) === false && s.writeBytes([1]) === of.SERIAL_ERROR && s.writeString("a").flush().drain().close() === s, label + " write");
}

function basics() {
    closed("new");
    const devices = s.getDeviceList();
    check(devices.every((d, i) => d.id === i && typeof d.name === "string" && typeof d.path === "string") && s.listDevices().length === devices.length, "devices");
    check(!s.setup("no-such-port") && !s.setup("no-such-port", 115200) && !s.setup(100000, 9600), "missing port");
    if (port) check(!s.setup("/dev/null"), "not a port");
    closed("failed");
    for (const f of [() => new S(1), () => s.setup(-1), () => s.setup(1.5), () => s.setup("a", 0), () => s.setup("a", "b"), () => s.setup({}), () => s.writeByte(), () => s.writeByte(256), () => s.writeByte("a"),
                     () => s.writeBytes(), () => s.writeBytes([1, -1]), () => s.writeBytes([NaN]), () => s.writeBytes("a"), () => s.writeString(1), () => s.readBytes(-1), () => s.readString("a"), () => s.flush(1)])
        check(message(f).startsWith("Invalid"), "accepted " + f);
    const other = new S();
    other.destroy();
    other.destroy();
    check(message(() => other.available()) === "Serial was destroyed" && message(() => other.readLine()) === "Serial was destroyed", "destroyed");
}

const all = Uint8Array.from({ length: 256 }, (_, i) => i);
const same = (a, b) => a.length === b.length && Array.from(a).every((v, i) => v === b[i]);
// The answers take time. Each step runs until it returns true.
const steps = [
    () => {
        check(s.setup(port, 115200) && s.isInitialized() && s.available() === 0 && s.readByte() === of.SERIAL_NO_DATA && s.readBytes().length === 0 && s.readString() === "" && s.readLine() === null, "open");
        check(s.writeBytes(all) === 256 && s.writeBytes([]) === 0, "write bytes");
        return true;
    },
    () => s.available() === 256,
    () => {
        check(s.readByte() === 0 && same(s.readBytes(9), all.slice(1, 10)) && s.available() === 246, "read bytes");
        const line = s.readLine(); // the byte 10 ends an empty line
        check(line === "" && s.readLine() === null && s.available() === 245, "empty line");
        check(s.readByte() === 11 && s.readString(2) === "\x0c\x0d" && same(s.readBytes(1000), all.slice(14)) && s.available() === 0, "bytes after a line");
        check(s.writeByte(255) && s.writeByte(65), "write byte");
        return true;
    },
    () => s.available() === 2,
    () => { check(s.readString() === "\ufffdA", "invalid text"); s.writeString("grüße 🎈\r\nzwei\n\nha").writeString("a\0b"); return true; },
    () => s.available() === 25,
    () => {
        check(s.readLine() === "grüße 🎈" && s.readLine() === "zwei" && s.readLine() === "" && s.readLine() === null && s.available() === 5, "lines");
        s.writeString("lf\nrest");
        return true;
    },
    () => s.available() === 12,
    () => {
        check(s.readLine() === "haa\0blf" && s.readLine() === null && s.available() === 4 && s.flush(false, true).available() === 4 && s.flush().available() === 0, "line in parts");
        s.writeString("x".repeat(3000));
        return true;
    },
    () => s.available() > 0,
    () => {
        check(s.setup(port.slice(5)) && s.isInitialized(), "setup again");
        for (let i = 0; i < 300; i++) check(s.setup(port, 57600), "leaked connection " + i);
        s.close();
        closed("closed");
        return true;
    },
];

let step = 0, frames = 0;
function draw() {
    if (!frames++) {
        basics();
        if (!port) step = steps.length;
    }
    if (step < steps.length && steps[step]()) step++;
    check(frames < 600, "step " + step + " takes too long, " + s.available());
    if (step < steps.length) return;
    console.log(port ? "SERIAL PASS" : "Only closed ports were tested, see serial_port.py");
    of.exit();
}
