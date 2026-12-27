"""Run with python3 network.py /path/to/ofJsRuntime /path/to/ofxNetworkBindings.dylib (.so on Linux, .dll on Windows) on a graphical desktop."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time

runtime = Path(sys.argv[1]).resolve()
library = Path(sys.argv[2]).resolve()
os.environ.setdefault("TERM", "dumb")

HELPERS = """
const { TCPClient, TCPServer, UDP } = ofx.network;
function check(value, label) { if (!value) throw Error("Failed: " + label); }
function throws(f, type, text = "") {
    try { f(); } catch (e) { check(e instanceof type && e.message.includes(text), f + " threw " + e); return; }
    throw Error("No error: " + f);
}
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const all = Uint8Array.from({ length: 256 }, (_, i) => i);
const nextFrame = () => { const now = of.getFrameNum(); return () => of.getFrameNum() > now + 1; };
// Runs the steps over several frames. Each yield waits until the function returns something.
function run(steps) {
    let wait = () => true, frames = 0, value;
    globalThis.draw = () => {
        try {
            while (value = wait()) {
                const step = steps.next(value);
                if (step.done) { console.log("NETWORK PASS"); of.exit(); return; }
                wait = step.value;
                frames = 0;
            }
            check(frames++ < 1200, "waiting for " + wait);
        } catch (e) { console.log(e + "\\n" + e.stack); of.exit(1); }
    };
}
"""

TCP = """
run((function* () {
    const server = new TCPServer(), client = new TCPClient();
    check(!server.isListening() && server.getPort() === 0 && server.getClients().length === 0, "not set up");
    check(!client.isConnected() && !client.send("x") && client.receive() === null && client.receiveBytes().length === 0, "not connected");
    check(client.setup({ host: "127.0.0.1", port: PORT, timeout: 1 }) === false, "nobody listens");
    check(server.setup(PORT) && server.isListening() && server.getPort() === PORT, "listen");
    check(new TCPServer().setup(PORT) === false, "used port");
    check(client.setup("127.0.0.1", PORT) && client.isConnected(), "connect");
    const [{ id, host, port }] = yield () => server.getClients().length === 1 && server.getClients();
    check(id === 0 && host === "127.0.0.1" && port > 0 && server.isClientConnected(id), "client");

    // Several messages at once, also empty ones
    for (const text of ["one", "", "zwei ü 🎈"]) check(client.send(text), "send");
    for (const text of ["one", "", "zwei ü 🎈"]) check((yield () => { const m = server.receive(id); return m !== null && [m]; })[0] === text, "message " + text);
    check(server.receive(id) === null, "no more");
    server.sendToAll("all");
    check(server.send(id, "you"), "send to client");
    check((yield () => client.receive()) === "all" && (yield () => client.receive()) === "you", "from server");

    // All bytes
    for (const data of [all, all.buffer, [...all], new Uint8Array(all.buffer, 10, 20), new Uint16Array(all.buffer)]) {
        check(client.sendRaw(data), "send bytes");
        const expected = Array.isArray(data) ? data : [...new Uint8Array(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength)];
        let got = [];
        yield () => { got.push(...server.receiveBytes(id)); return got.length >= expected.length; };
        check(same(got, expected), "bytes");
    }
    server.sendRawToAll([1, 2]);
    server.sendRaw(id, "ü");
    let got = [];
    yield () => { got.push(...client.receiveBytes()); return got.length >= 4; };
    check(same(got, [1, 2, 0xC3, 0xBC]), "raw from server " + got);

    // More than the system takes at once
    const large = "0123456789".repeat(1e6);
    check(client.send(large) && client.send("after") && client.getPendingBytes() > 0, "large message");
    check((yield () => server.receive(id)) === large && (yield () => server.receive(id)) === "after", "large message arrives");
    check(client.getPendingBytes() === 0, "all sent");
    check(server.send(id, large) && server.getPendingBytes(id) > 0, "large from server");
    check((yield () => client.receive()) === large, "large message from server");
    let accepted = 0;
    while (accepted < 20 && client.send(large)) accepted++;
    check(accepted >= 6 && accepted < 20 && client.isConnected(), "limit " + accepted);
    for (let i = 0; i < accepted; i++) check((yield () => server.receive(id)) === large, "waiting message " + i);

    // The last messages can still be read
    client.send("bye 1");
    client.send("bye 2");
    client.close();
    check(!client.isConnected() && !client.send("x"), "closed");
    yield nextFrame();
    check(server.receive(id) === "bye 1" && server.receive(id) === "bye 2", "messages after closing");
    yield () => server.getClients().length === 0;
    check(!server.isClientConnected(id) && !server.send(id, "x") && server.receive(id) === null && server.receiveBytes(id).length === 0, "gone client");

    client.setup("127.0.0.1", PORT);
    check((yield () => server.getClients()[0]).id === 1, "new id");
    check(server.disconnectClient(1) && !server.disconnectClient(1), "disconnect");
    yield () => !client.isConnected();

    // Lost clients close their connections
    for (let i = 0; i < 300; i++) {
        check(new TCPClient().setup("127.0.0.1", PORT), "lost client " + i);
        if (i % 20 === 0) yield nextFrame(); // the system queues only some
    }
    yield nextFrame();
    yield () => server.getClients().length === 0;
    client.setup("127.0.0.1", PORT);
    server.close();
    yield () => !client.isConnected();
    check(!server.isListening() && server.setup(PORT), "listen again at once");

    for (const a of [[], [0], ["a"], [1.5], [null], [5, 5], [{ port: 5, delimiter: "" }]]) throws(() => new TCPServer().setup(...a), TypeError);
    for (const a of [[], [5], ["a"], ["a", 0], ["a", 70000], ["", 5], [{ port: 5, timeout: 0 }], ["a\\0", 5]]) throws(() => new TCPClient().setup(...a), TypeError);
    for (const v of [undefined, null, 5, [256], [0.5], ["a"], {}]) throws(() => client.sendRaw(v), TypeError);
    for (const v of [5, undefined, "a\\0b"]) throws(() => client.send(v), TypeError);
    throws(() => server.send("0", "a"), TypeError);
    client.destroy();
    server.destroy();
    throws(() => client.send("x"), Error, "TCPClient was destroyed");
    throws(() => server.getClients(), Error, "TCPServer was destroyed");
})());
"""

UDP = """
run((function* () {
    const receiver = new UDP(PORT), sender = new UDP("127.0.0.1", PORT);
    check(receiver.getNextMessage() === null && receiver.send("x") === false, "receiver has no target");
    check(new UDP().setup(PORT) === false, "used port");
    const shared = new UDP({ receivePort: PORT2, reuse: true });
    check(new UDP().setup({ receivePort: PORT2, reuse: true }), "shared port");
    for (const data of ["text ü", all, [], "x".repeat(65507)]) check(sender.send(data) === true, "send");
    const next = socket => () => socket.getNextMessage();
    const first = yield next(receiver);
    check(first.text === "text ü" && same([...first.bytes.slice(-2)], [0xC3, 0xBC]) && first.remoteHost === "127.0.0.1", "text");
    check(same([...(yield next(receiver)).bytes], [...all]), "bytes");
    sender.send([65, 0, 66, 255]);
    check((yield next(receiver)).text.length === 65507, "largest message");
    check((yield next(receiver)).text === "AB\ufffd", "text without zeros");
    throws(() => sender.send("x".repeat(65508)), Error, "at most 65507");

    // Answers arrive at the socket that sent, which keeps its target
    const answer = new UDP(first.remoteHost, first.remotePort);
    answer.send("answer");
    check((yield next(sender)).text === "answer" && sender.send("again") && (yield next(receiver)).text === "again", "answer");

    // Sending to a port without a listener does not stop receiving
    const both = new UDP({ host: "127.0.0.1", port: PORT3, receivePort: PORT4 });
    for (let i = 0; i < 5; i++) both.send("lost");
    new UDP("127.0.0.1", PORT4).send("found");
    check((yield next(both)).text === "found", "after unreachable port");

    receiver.close();
    check(receiver.getNextMessage() === null, "closed");
    for (let i = 0; i < 500; i++) check(new UDP().setup(PORT), "lost socket " + i);
    for (const a of [[], ["a"], [0], ["a", 0], [{}], [{ host: "a" }], [{ port: 5, ttl: 256 }], [{ port: 5, multicast: "239.1.1.1" }], [{ port: 5, reuse: 1 }]])
        throws(() => new UDP().setup(...a), TypeError);
    check(new UDP().setup({ receivePort: PORT, multicast: "1.2.3.4" }) === false, "not a multicast address");
    check(new UDP().setup("does-not-exist.invalid", 5) === false, "unknown host");
    sender.destroy();
    throws(() => sender.send("x"), Error, "UDP was destroyed");
})());
"""


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def write(name, source):
    folder = root / name
    (folder / "chocons").mkdir(parents=True)
    shutil.copy(library, folder / "chocons")
    for i in ("4", "3", "2", ""):
        source = source.replace("PORT" + i, str(free_port()))
    (folder / "sketch.js").write_text(HELPERS + source, encoding="utf-8")
    return folder / "sketch.js"


def steps(name, source):
    result = subprocess.run([runtime, "-f", write(name, source)], capture_output=True, timeout=120)
    log = (result.stdout + result.stderr).decode(errors="replace")
    if result.returncode or "NETWORK PASS" not in log:
        raise SystemExit(f"{name} ended with {result.returncode}\n{log[-3000:]}")


def other_programs():
    """A server with lines of text for a client that is not ofxNetwork, and a reload."""
    port = free_port()
    path = write("lines", f"""
        const server = new TCPServer({{ port: {port}, delimiter: "\\n" }});
        console.log("VERSION 1 " + server.isListening());
        function draw() {{
            for (const {{ id }} of server.getClients())
                for (let line; (line = server.receive(id)) !== null;) server.sendRaw(id, "1 got " + line + "\\n");
        }}""")
    log = path.with_suffix(".log")
    with log.open("w") as output:
        app = subprocess.Popen([runtime, "-f", path, "--watch"], stdout=output, stderr=subprocess.STDOUT)
    try:
        for version in "12":
            if version == "2":
                time.sleep(1.1)  # some file systems store seconds
                path.write_text(path.read_text(encoding="utf-8").replace("VERSION 1", "VERSION 2").replace("1 got", "2 got"), encoding="utf-8")
            deadline = time.monotonic() + 20
            while f"VERSION {version} true" not in log.read_text(errors="replace"):
                if app.poll() is not None or time.monotonic() > deadline:
                    raise SystemExit("server does not start\n" + log.read_text(errors="replace"))
                time.sleep(0.05)
            with socket.create_connection(("127.0.0.1", port), 10) as s:
                # Parts of characters and lines
                for part in (b"a\nb", b"b\n\xc3", b"\xbc\n"):
                    s.sendall(part)
                    time.sleep(0.1)
                expected = f"{version} got a\n{version} got bb\n{version} got ü\n".encode()
                received = b""
                while len(received) < len(expected):
                    data = s.recv(1000)
                    if not data:
                        break
                    received += data
                if received != expected:
                    raise SystemExit(f"lines: {received}")
    finally:
        app.kill()
        app.wait()


with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporary:
    root = Path(temporary).resolve()
    steps("tcp", TCP)
    steps("udp", UDP)
    other_programs()
print("NETWORK CHOCON PASS")
