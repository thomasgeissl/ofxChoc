"""Run with python3 hot_reload.py /path/to/ofJsRuntime on a graphical desktop."""
from pathlib import Path
import subprocess
import sys
import tempfile
import time


def sketch(version):
    return """
let stored = [];
const [points, setPoints] = useState(() => { throw Error("reinitialized"); });
const [count] = useState(0);
if (points()[0].x !== 42 || count() !== 3) throw Error("lost hook state");
const target = new of.Fbo();
function setup() {
    target.allocate(64, 64);
    if (hotState.points[0].x !== 42) throw Error("lost points");
    if (typeof obsolete !== "undefined") throw Error("stale callback");
}
function draw() {
    target.begin();
    of.background(0);
    target.end();
    if (!stored.length) {
        stored.push(1);
        console.log("DRAW_VERSION");
    }
}
""".replace("VERSION", version)


with tempfile.TemporaryDirectory() as directory:
    path = Path(directory) / "sketch.js"
    log = path.with_suffix(".log")
    path.write_text("""
let stored = [];
const [points, setPoints] = useState(() => []);
const [count, setCount] = useState(0);
setPoints(prev => [...prev, {x:42}]);
setCount(2);
setCount(n => n + 1);
hotState.points = points();
function obsolete() {}
console.log('READY');
""")
    with log.open("w") as output:
        app = subprocess.Popen([sys.argv[1], "-f", str(path), "--watch"],
                               stdout=output, stderr=subprocess.STDOUT)
        try:
            for source, marker in [(None, "READY"), (sketch("one"), "DRAW_one"),
                                   (sketch("two"), "DRAW_two"),
                                   ("useState([])[1]([]); hotState.points = []; throw Error('intentional');", "intentional"),
                                   (sketch("recovered"), "DRAW_recovered")]:
                if source:
                    path.write_text(source)
                deadline = time.monotonic() + 6
                while marker not in log.read_text():
                    if app.poll() is not None or time.monotonic() > deadline:
                        raise AssertionError(f"Missing {marker}\n{log.read_text()}")
                    time.sleep(0.05)
                print(marker)
        finally:
            app.terminate()
            try:
                app.wait(timeout=5)
            except subprocess.TimeoutExpired:
                app.kill()
                app.wait()
                raise
