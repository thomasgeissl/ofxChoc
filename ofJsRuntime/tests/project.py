"""Run with python3 project.py /path/to/ofJsRuntime. The last check needs a graphical desktop."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time

runtime = str(Path(sys.argv[1]).resolve())
types = (Path(__file__).resolve().parents[2] / "examples-js/of.d.ts").read_bytes()


def run(*args, code=0):
    result = subprocess.run([runtime, *args], capture_output=True, text=True, timeout=20, cwd=root)
    if result.returncode != code:
        raise SystemExit(f"{args} returned {result.returncode}\n{result.stdout}{result.stderr}")
    return result.stdout + result.stderr


def check(value, label):
    if not value:
        raise SystemExit(f"Failed: {label}")


with tempfile.TemporaryDirectory() as temporary:
    root = Path(temporary).resolve()
    folder = root / "new/my sketch ü"
    run("--init", "new/my sketch ü/")
    check(sorted(p.name for p in folder.iterdir()) == ["jsconfig.json", "of.d.ts", "sketch.js"], "files")
    check((folder / "of.d.ts").read_bytes() == types, "same definitions as in examples-js")
    check(json.loads((folder / "jsconfig.json").read_text())["include"], "configuration")

    # A second run must not change anything.
    (folder / "sketch.js").write_text("mine")
    check("already exists" in run("--init", str(folder), code=1), "existing project")
    check((folder / "sketch.js").read_text() == "mine", "sketch kept")
    other = root / "other"
    other.mkdir()
    (other / "jsconfig.json").write_text("{}")
    run(f"--init={other}", code=1)
    check([p.name for p in other.iterdir()] == ["jsconfig.json"], "nothing written next to existing files")

    (folder / "of.d.ts").write_text("old")
    run("--types", str(folder))
    check((folder / "of.d.ts").read_bytes() == types and (folder / "sketch.js").read_text() == "mine", "updated definitions")
    check("not a folder" in run("--types", "missing", code=1), "missing folder")
    run("--init=", code=1)
    (root / "file").write_text("")
    run("--init", "file/sketch", code=1)

    run("--init")
    check((root / "sketch.js").exists(), "current folder")
    with (root / "log").open("w") as log:
        app = subprocess.Popen([runtime, "-f", str(root / "sketch.js")], stdout=log, stderr=subprocess.STDOUT)
        time.sleep(4)
        running = app.poll() is None
        app.kill()
        app.wait()
    check(running and "[ error ]" not in (root / "log").read_text(), "sketch starts")
print("PROJECT PASS")
