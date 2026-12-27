"""Run with python3 midi.py /path/to/ofJsRuntime /path/to/ofxMidiBindings.dylib (.so on Linux, .dll on Windows) on a graphical desktop.

Sends messages through a virtual port. Windows has none, and Linux needs /dev/snd/seq, so less is tested without them."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

runtime = Path(sys.argv[1]).resolve()
library = Path(sys.argv[2]).resolve()
os.environ.setdefault("TERM", "dumb")

SKETCH = r"""
const midi = ofx.midi, NAME = "ofxChoc test " + Date.now();
function check(value, label) { if (!value) throw Error("Failed: " + label); }
function throws(f, type, text = "") {
    try { f(); } catch (e) { check(e instanceof type && e.message.includes(text), f + " threw " + e); return; }
    throw Error("No error: " + f);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let input, output, sent, received = [];

function start() {
    check(midi.NOTE_ON === 0x90 && midi.SYSTEM_RESET === 0xFF, "constants");
    if (!SYSTEM) {
        try { new midi.In(); } catch (e) { console.log("MIDI PASS without MIDI: " + e.message.split("\n")[0]); of.exit(); return; }
    }
    input = new midi.In();
    output = new midi.Out();
    check(!input.isOpen() && input.getPort() === -1 && input.getName() === "" && input.getNextMessage() === null, "closed input");
    check(!output.isOpen() && output.sendNoteOn(1, 60) === false, "closed output");
    check(Array.isArray(input.getPortList()) && Array.isArray(output.getPortList()), "lists");
    check(input.openPort(9999) === false && !input.isOpen() && output.openPort(9999) === false && !output.isOpen(), "missing number");
    check(input.openPort("does not exist") === false && output.openPort("does not exist") === false, "missing name");
    for (const v of [-1, 1.5, "", null, {}]) throws(() => input.openPort(v), TypeError);
    for (const a of [[0, 60], [17, 60], [1, 128], [1, -1], [1, 60, 128], [1], [1, 60.5]]) throws(() => output.sendNoteOn(...a), TypeError);
    for (const v of [-1, 16384, undefined]) throws(() => output.sendPitchBend(1, v), TypeError);
    for (const v of [[], [60], [0x90, 60], [0x90, 60, 128], [0xF0, 1], [0xF0, 200, 0xF7], [0xF4], [0xF7], "a", undefined]) throws(() => output.sendBytes(v), TypeError);
    throws(() => input.ignoreTypes(1), TypeError);
    for (let i = 0; i < 30; i++) { new midi.In(); new midi.Out(); }
    if (WINDOWS) {
        check(output.openVirtualPort(NAME) === false && !output.isOpen(), "no virtual ports");
        finish();
        return;
    }
    check(output.openVirtualPort(NAME) && output.isOpen() && output.isVirtual() && output.getName() === NAME, "virtual port");
    check(input.getPortList().some(name => name.includes(NAME)), "in the list");
    check(input.openPort(NAME) && input.isOpen() && !input.isVirtual() && input.getName().includes(NAME) && input.getPort() >= 0, "open by name");
    input.ignoreTypes(false, false, true);
    sent = [
        [() => output.sendNoteOn(1, 60), [0x90, 60, 64], { status: midi.NOTE_ON, channel: 1, pitch: 60, velocity: 64 }],
        [() => output.sendNoteOff(16, 127, 0), [0x8F, 127, 0], { status: midi.NOTE_OFF, channel: 16, pitch: 127, velocity: 0 }],
        [() => output.sendControlChange(2, 7, 100), [0xB1, 7, 100], { status: midi.CONTROL_CHANGE, channel: 2, control: 7, value: 100 }],
        [() => output.sendProgramChange(3, 5), [0xC2, 5], { status: midi.PROGRAM_CHANGE, channel: 3, value: 5 }],
        [() => output.sendPitchBend(4, 8193), [0xE3, 1, 64], { status: midi.PITCH_BEND, channel: 4, value: 8193 }],
        [() => output.sendAftertouch(5, 9), [0xD4, 9], { status: midi.AFTERTOUCH, channel: 5, value: 9 }],
        [() => output.sendPolyAftertouch(6, 61, 10), [0xA5, 61, 10], { status: midi.POLY_AFTERTOUCH, channel: 6, pitch: 61, value: 10 }],
        [() => output.sendBytes([0xF0, 1, 2, 3, 0xF7]), [0xF0, 1, 2, 3, 0xF7], { status: midi.SYSEX, channel: 0 }],
        [() => output.sendBytes(Uint8Array.of(0xF8)), [0xF8], { status: midi.TIME_CLOCK }],
        [() => output.sendBytes([0xFE]), null],
        [() => output.sendNoteOn(1, 1, 1), [0x90, 1, 1], { pitch: 1 }]];
    for (const [send] of sent) check(send() === true, "send " + send);
}

function finish() {
    if (input.isOpen()) {
        const expected = sent.filter(s => s[1]);
        check(same(received.map(m => m.bytes), expected.map(s => s[1])), "bytes " + JSON.stringify(received.map(m => m.bytes)));
        expected.forEach(([, , values], i) => { for (const key in values) check(received[i][key] === values[key], key + " of " + i); });
        check(received.every(m => m.portName.includes(NAME) && m.port === input.getPort() && m.deltatime >= 0), "port of messages");
        input.closePort();
        check(!input.isOpen() && input.getName() === "", "closed");
    }
    input.destroy();
    output.destroy();
    throws(() => input.getPortList(), Error, "In was destroyed");
    throws(() => output.sendNoteOn(1, 1), Error, "Out was destroyed");
    console.log("MIDI PASS");
    of.exit();
}

function draw() {
    try {
        if (of.getFrameNum() < 2) return;
        if (!input) return start();
        if (!sent) return;
        while (input.hasWaitingMessages()) received.push(input.getNextMessage());
        if (received.length >= sent.length - 1 || of.getFrameNum() > 600) finish();
    } catch (e) { console.log(e + "\n" + e.stack); of.exit(1); }
}
"""

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporary:
    folder = Path(temporary).resolve()
    (folder / "chocons").mkdir()
    shutil.copy(library, folder / "chocons")
    system = sys.platform != "linux" or os.access("/dev/snd/seq", os.R_OK | os.W_OK)
    values = f"const SYSTEM = {str(system).lower()}, WINDOWS = {str(sys.platform == 'win32').lower()};\n"
    (folder / "sketch.js").write_text(values + SKETCH, encoding="utf-8")
    result = subprocess.run([runtime, "-f", folder / "sketch.js"], capture_output=True, timeout=60)
    log = (result.stdout + result.stderr).decode(errors="replace")
    passed = [line for line in log.splitlines() if "MIDI PASS" in line]
    if result.returncode or not passed:
        raise SystemExit(f"Ended with {result.returncode}\n{log[-3000:]}")
print(passed[0].replace("MIDI PASS", "MIDI CHOCON PASS"))
