"""Run with python3 chocons.py /path/to/ofJsRuntime /path/to/ofxOscBindings.dylib (.so on Linux, .dll on Windows) on a graphical desktop.
Needs a C++ compiler for the broken plugins, set CXX if it is not called c++. On Windows, run it in the UCRT64 shell of MSYS2 with PYTHONUTF8=1."""
import json
import os
from pathlib import Path
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time

runtime = Path(sys.argv[1]).resolve()
library = Path(sys.argv[2]).resolve()
addon = Path(__file__).resolve().parents[2]
mac = sys.platform == "darwin"
windows = sys.platform == "win32"
int64 = not windows  # ofxOsc of openFrameworks 0.12.2 has only 32 bits there
os.environ.setdefault("TERM", "dumb")


def check(value, label, log=""):
    if not value:
        raise SystemExit(f"Failed: {label}\n{log}")


def sketch(name, source, plugins=()):
    folder = root / name
    (folder / "chocons").mkdir(parents=True)
    for plugin in plugins:
        shutil.copy(plugin, folder / "chocons")
    (folder / "sketch.js").write_text(source)
    return folder / "sketch.js"


def run(path, app=runtime):
    result = subprocess.run([app, "-f", path], capture_output=True, timeout=40)
    log = (result.stdout + result.stderr).decode(errors="replace")
    check(result.returncode == 0, f"{path.parent.name} ended with {result.returncode}", log)
    return log


def plugin(name, source, *options):
    path = root / f"{name}{library.suffix}"
    (root / "plugin.cpp").write_text('#include "choc_javascript.h"\n#include <string>\n' + source)
    system = ["-undefined", "dynamic_lookup"] if mac else [runtime.parent / "libofJsRuntime.a"] if windows else []
    subprocess.run([os.environ.get("CXX", "c++"), "-std=c++20", "-shared", *([] if windows else ["-fPIC"]),
                    f"-I{addon}/libs/choc/javascript", root / "plugin.cpp", "-o", path, *system, *options], check=True)
    return path


def padded(data):
    return data + b"\0" * (4 - len(data) % 4)


def packet(address, types, *values):
    return padded(address.encode()) + padded(b"," + types.encode()) + b"".join(values)


def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start(path, *options):
    log = path.with_suffix(".log")
    app = subprocess.Popen([runtime, "-f", path, *options], stdout=log.open("w"), stderr=subprocess.STDOUT)
    return app, log


def wait(app, log, marker):
    deadline = time.monotonic() + 20
    while marker not in log.read_text(errors="replace"):
        check(app.poll() is None and time.monotonic() < deadline, f"waiting for {marker}", log.read_text(errors="replace"))
        time.sleep(0.05)


def loading():
    entry = 'extern "C" void ofxChoc_registerChocon(choc::javascript::Context& c)'
    # The version of the runtime is also in the library that it accepts.
    version = next(line for line in library.read_bytes().split(b"\0") if b" for openFrameworks " in line).decode()
    current = f'extern "C" const char* ofxChoc_choconVersion() {{ return "{version}"; }}\n'
    other = 'extern "C" const char* ofxChoc_choconVersion() { return "0 for openFrameworks 0.1"; }\n'
    missing = []
    if windows:  # Its linker needs to know where the function should be.
        (root / "missing.def").write_text("EXPORTS\n_Z14ofDoesNotExistNSt7__cxx1112basic_stringIcSt11char_traitsIcESaIcEEE\n")
        subprocess.run(["dlltool", "-D", runtime.name, "-d", root / "missing.def", "-l", root / "missing.a"], check=True)
        missing = [root / "missing.a"]
    broken = [
        plugin("a_throws", current + entry + '{ c.evaluateExpression("nope.nope"); }'),
        plugin("b_missing", "void ofDoesNotExist(std::string);\n" + current + entry
               + '{ c.registerFunction("missing", [](choc::javascript::ArgumentList) { ofDoesNotExist("x"); return choc::value::Value(); }); }', *missing),
        plugin("c_unversioned", entry + " {}"),
        plugin("d_other", other + entry + " {}"),
        plugin("e_nothing", current),
        root / f"f_garbage{library.suffix}"]
    broken[-1].write_text("garbage")
    works = plugin("g_works", current + entry + '{ c.evaluateExpression("globalThis.works = true"); }')
    log = run(sketch("broken", 'console.log("works " + globalThis.works); function draw() { of.exit(); }', [*broken, works]))
    for text in ("Cannot register chocon a_throws", "Cannot load chocon b_missing", "Windows error 127" if windows else "ofDoesNotExist",
                 "Cannot load chocon c_unversioned", "older version of ofxChoc", "0 for openFrameworks 0.1",
                 "no function ofxChoc_registerChocon", "Cannot load chocon f_garbage", "loaded chocon: g_works", "works true"):
        check(text in log, text, log)

    path = sketch("bundle", 'console.log("osc " + typeof globalThis.ofx?.osc); function draw() { of.exit(); }')
    if mac and runtime.parent.name == "MacOS":
        app = root / "release" / runtime.parents[2].name
        shutil.copytree(runtime.parents[2], app, symlinks=True)
        (app / "Contents/Resources/data/chocons").mkdir(parents=True, exist_ok=True)
        shutil.copy(library, app / "Contents/Resources/data/chocons")
        log = run(path, app / "Contents/MacOS" / runtime.name)
        check("osc object" in log, "chocon in the app bundle", log)


def folders():
    entry = 'extern "C" void ofxChoc_registerChocon(choc::javascript::Context& c)'
    version = next(line for line in library.read_bytes().split(b"\0") if b" for openFrameworks " in line).decode()
    base = root / "folders"

    def add(name, folder, value, variable=None):
        (folder / "chocons").mkdir(parents=True, exist_ok=True)
        shutil.copy(plugin(name, f'extern "C" const char* ofxChoc_choconVersion() {{ return "{version}"; }}\n' + entry
                           + f' {{ c.evaluateExpression("globalThis.{variable or name} = \'{value}\'"); }}'), folder / "chocons")

    path = base / "sketches" / "deep" / "sketch.js"
    path.parent.mkdir(parents=True)
    path.write_text('console.log("found " + [globalThis.near, globalThis.far]); function draw() { of.exit(); }')
    add("near", base / "sketches", "above")
    add("near", path.parent, "own")
    add("far", base, "top")
    check("found own,top" in run(path), "own and upper folders")
    # The nearest one also wins if the files have different names.
    add("a_same", base, "wrong", "near")
    add("z_same", base, "wrong", "near")
    check("found own,top" in run(path), "same variable in files with different names")
    (path.parent / "chocons" / f"near{library.suffix}").write_text("garbage")
    check("found above,top" in run(path), "broken own file")
    for name in ("a_same", "z_same"):
        (base / "chocons" / f"{name}{library.suffix}").unlink()
    shutil.rmtree(path.parent / "chocons")
    check("found above,top" in run(path), "only upper folders")
    check("found above,top" in run(path.parent / ".." / "deep" / "sketch.js"), "path with ..")
    # A sketch does not get those of neighbors.
    (base / "sketch.js").write_text(path.read_text())
    check("found ,top" in run(base / "sketch.js"), "neighbors")
    if not windows:
        base.chmod(0o777)
        log = run(path)
        check("found above," in log and "all users can change it" in log and "found above,top" not in log, "public folder", log)
        base.chmod(0o755)


def receiving():
    port = free_port()
    path = sketch("receive", f"""
        const receiver = new ofx.osc.Receiver({port});
        console.log("ready " + receiver.isListening());
        function draw() {{
            while (receiver.hasWaitingMessages()) {{
                const m = receiver.getNextMessage();
                console.log("got " + JSON.stringify([m.address, ...m.args]));
                if (m.address === "/end") of.exit();
            }}
        }}""", [library])
    messages = [
        (packet("/float", "ff", struct.pack(">ff", 1234567, 0.5)), [1234567, 0.5]),
        (packet("/double", "d", struct.pack(">d", 3.141592653589793)), [3.141592653589793]),
        (packet("/int", "ih", struct.pack(">iq", -5, 2**40 + 1)), [-5, 2**40 + 1 if int64 else None]),
        (packet("/text", "sS", padded('a\tb "ü"\n\x01'.encode()), padded(b"symbol")), ['a\tb "ü"\n\x01', "symbol"]),
        (packet("/nan", "f", struct.pack(">f", float("nan"))), [None]),  # JSON has no NaN
        (packet("/bool", "TF"), [True, False]),
        (packet("/char", "c", struct.pack(">I", 65)), ["A"]),
        (packet("/color", "r", bytes([255, 128, 0, 64])), [{"r": 255, "g": 128, "b": 0, "a": 64}]),
        (packet("/midi", "m", bytes([1, 0x90, 64, 127])), [[1, 144, 64, 127]]),
        (packet("/time", "tt", struct.pack(">II", 2208988800 + 5, 2**31), struct.pack(">Q", 1)), [5500, 0] if int64 else [None, None]),
        (packet("/blob", "b", struct.pack(">i", 3) + b"abc\0"), [{"type": "blob", "size": 3, "base64": "YWJj"}]),
        (packet("/empty", ""), []),
        (packet("/end", ""), [])]
    app, log = start(path)
    try:
        wait(app, log, "ready true")
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            for data, _ in messages:
                s.sendto(data, ("127.0.0.1", port))
                time.sleep(0.01)
        check(app.wait(20) == 0, "receiver ends", log.read_text())
    finally:
        app.kill()
        app.wait()
    received = [json.loads(line[4:]) for line in log.read_text().split("\n") if line.startswith("got ")]
    for (_, expected), (address, *args) in zip(messages, received, strict=True):
        check(args == expected, f"{address}: {args}")


def sending():
    target = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    target.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 1 << 20)
    target.bind(("127.0.0.1", 0))
    target.settimeout(5)
    host = f'"127.0.0.1", {target.getsockname()[1]}'
    path = sketch("send", f"""
        const osc = ofx.osc, sender = new osc.Sender({host});
        const check = (value, label) => {{ if (!value) throw Error(label); }};
        const throws = (f, type, text = "") => {{
            try {{ f(); }} catch (e) {{ check(e instanceof type && e.message.includes(text), f + " threw " + e); return; }}
            throw Error("No error: " + f);
        }};
        check(sender.isReady(), "ready");
        if (!{str(int64).lower()}) throws(() => sender.send("/x", 2147483648), Error, "osc.double");
        check(sender.send("/numbers", 1, -2147483648, {"2147483648" if int64 else "5"}, 0.5, osc.float(1), osc.double(0.1), 1e300) === true, "result");
        sender.send("/others", "ü", true, false, null, {{ type: "blob", base64: "YWJj" }});
        sender.send("/empty");
        check(sender.sendBlob("/blob", "YWJj") === 3, "blob");
        check(sender.sendBlob("/large", "A".repeat(65480 / 4 * 4)) > 0, "large blob");
        for (const value of [undefined, [1], {{}}, () => 1, "a\\0b"]) throws(() => sender.send("/x", value), TypeError, "OSC messages");
        for (const address of [undefined, "", 5]) throws(() => sender.send(address, 1), TypeError);
        throws(() => osc.float("1"), TypeError);
        throws(() => sender.sendBlob("/x", "%%%"), Error, "base64");
        throws(() => sender.sendBlob("/x", "A".repeat(400000)), Error, "at most 65507");
        check(sender.sendBlobFromFile("/x", "missing.file") === 0, "missing file");
        check(new osc.Sender().send("/x", 1) === false, "not set up");
        for (const args of [[], [5, 5], ["localhost"], ["localhost", 0], ["localhost", 70000], [{{ host: "a" }}]])
            throws(() => new osc.Sender().setup(...args), TypeError);
        for (const args of [[], ["abc"], [0], [1.5], [null], ["localhost", 5, 5]]) throws(() => new osc.Receiver().setup(...args), TypeError);

        const port = {free_port()}, receiver = new osc.Receiver();
        check(receiver.getNextMessage() === null && !receiver.isListening(), "not listening");
        check(receiver.setup({{ host: "127.0.0.1", port, reuse: false }}) === true && receiver.getPort() === port, "settings");
        check(new osc.Receiver().setup({{ host: "127.0.0.1", port, reuse: false }}) === false, "used port");
        receiver.stop();
        check(!receiver.isListening() && receiver.start() && receiver.isListening(), "start again");
        receiver.destroy();
        throws(() => receiver.hasWaitingMessages(), Error, "Receiver was destroyed");
        // Works only if lost receivers close their sockets.
        for (let i = 0; i < 500; i++) check(new osc.Receiver().setup({{ port, reuse: false }}), "lost receiver " + i);
        sender.send("/end");
        sender.destroy();
        throws(() => sender.send("/x"), Error, "Sender was destroyed");
        console.log("SENT");
        function draw() {{ of.exit(); }}""", [library])
    app, log = start(path)
    try:
        wait(app, log, "SENT")
        received = {}
        while b"/end" not in received:
            data = target.recv(70000)
            address = data[:data.index(b"\0")]
            types = data[len(padded(address)):]
            names = types[:types.index(b"\0")]
            received[address] = (names, types[len(padded(names)):])
    finally:
        app.kill()
        app.wait()
        target.close()
    blob = struct.pack(">i", 3) + b"abc\0"
    third = ("h", "q", 2**31) if int64 else ("i", "i", 5)
    check(received[b"/numbers"] == (f",ii{third[0]}ffdd".encode(), struct.pack(f">ii{third[1]}ffdd", 1, -2**31, third[2], 0.5, 1, 0.1, 1e300)),
          "numbers", received)
    check(received[b"/others"] == (b",sTFNb", padded("ü".encode()) + blob), "other values", received)
    check(received[b"/empty"] == (b",", b"") and received[b"/blob"] == (b",b", blob), "empty message and blob", received)
    check(len(received[b"/large"][1]) > 49000, "large blob arrived")


def reloading():
    port = free_port()
    source = f"""const receiver = new ofx.osc.Receiver();
        console.log("VERSION 1 " + receiver.setup({{ port: {port}, reuse: false }}));
        function draw() {{ while (receiver.hasWaitingMessages()) {{ receiver.getNextMessage(); console.log("message for 1"); }} }}"""
    path = sketch("reload", source, [library])
    app, log = start(path, "--watch")
    try:
        for version in "12":
            if version == "2":
                time.sleep(1.1)  # some file systems store seconds
                path.write_text(source.replace("VERSION 1", "VERSION 2").replace("for 1", "for 2"))
            wait(app, log, f"VERSION {version} true")
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.sendto(packet("/x", ""), ("127.0.0.1", port))
            wait(app, log, f"message for {version}")
    finally:
        app.kill()
        app.wait()


with tempfile.TemporaryDirectory() as temporary:
    root = Path(temporary).resolve()
    failed = False
    for test in (loading, folders, receiving, sending, reloading):
        try:
            test()
        except (Exception, SystemExit) as error:
            print(f"{test.__name__}: {error!r}" if isinstance(error, Exception) else f"{test.__name__}: {error}")
            failed = True
if failed:
    sys.exit(1)
print("CHOCONS PASS")
