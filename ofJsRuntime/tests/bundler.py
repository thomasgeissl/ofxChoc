"""Run with python3 bundler.py /path/to/ofJsRuntime /path/to/esbuild on a graphical desktop.
Without the second path, it only tests what happens without esbuild."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

runtime = sys.argv[1]
esbuild = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
EXIT = "\nfunction setup() { of.exit(); }"


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)


def environment(path):
    return {**os.environ, "PATH": f"{path}:/usr/bin:/bin", "TMPDIR": str(temporary)}


def run(name, source, path):
    write(folder / name, source)
    result = subprocess.run([runtime, "-f", str(folder / name)], capture_output=True, text=True, timeout=20, env=environment(path))
    return result.stdout + result.stderr


def expect(log, *markers, absent=()):
    for marker in markers:
        if marker not in log:
            raise SystemExit(f"Missing {marker}\n{log}")
    for marker in absent:
        if marker in log:
            raise SystemExit(f"Unexpected {marker}\n{log}")


# Sketches that fail to load keep the window open.
def fails(name, source, path):
    write(folder / name, source)
    app = subprocess.Popen([runtime, "-f", str(folder / name)], stdout=log.open("w"), stderr=subprocess.STDOUT, env=environment(path))
    try:
        wait(app, 0, "[ error ]")
        time.sleep(0.3)
    finally:
        app.kill()
        app.wait()
    return log.read_text()


def wait(app, start, marker):
    deadline = time.monotonic() + 15
    while marker not in log.read_text()[start:]:
        if app.poll() is not None or time.monotonic() > deadline:
            raise SystemExit(f"Missing {marker}\n{log.read_text()}")
        time.sleep(0.05)


with tempfile.TemporaryDirectory() as directory:
    root = Path(directory).resolve()
    folder = root / "it's a sketch ü"
    temporary, nothing, log = root / "tmp", root / "nothing", root / "log"
    for path in (folder, temporary, nothing):
        path.mkdir()
    modules = folder / "node_modules"
    write(modules / "modern/package.json", '{"name": "modern", "main": "old.js", "module": "new.js"}')
    write(modules / "modern/new.js", "export class Modern { static #a = 1; static { this.value = this.#a + 1; } }\nexport const unused = 'unused text';")
    write(modules / "@scope/old/package.json", '{"name": "@scope/old", "main": "index.js"}')
    write(modules / "@scope/old/index.js", "\nexports.old = 'common';\nexports.fail = () => { throw Error('in package'); };")
    write(modules / "native/package.json", '{"name": "native", "main": "index.js"}')
    write(modules / "native/index.js", "require('fs');")
    write(folder / "part.js", "export const part = 'part';")
    write(folder / "typed.ts", "export interface Named { name: string }\nexport const typed = (value: Named): string => value.name;")

    # Without esbuild, only sketches that need it fail.
    expect(run("a.js", '// like import x from "three"\nimport { part } from "./part.js"; console.log(part);' + EXIT, nothing), "part", absent=["error"])
    expect(run("a.js", 'console.log("script " + typeof globalThis.setup);' + EXIT, nothing), "script function", absent=["error"])
    log_text = fails("a.js", 'import * as THREE from "three/addons/x.js";', nothing)
    expect(log_text, "Cannot find module 'three/addons/x.js'", f"Run this in {folder}:\n    npm install three esbuild\n", "https://esm.sh/three/addons/x.js")
    expect(fails("a.js", 'import { old } from "@scope/old/index.js";', nothing), "need esbuild", "npm install --save-dev esbuild", absent=["esm.sh"])
    expect(fails("a.ts", "const a: number = 1;", nothing), "TypeScript needs esbuild", "npm install --save-dev esbuild")
    expect(fails("a.js", 'import { typed } from "./typed";', nothing), "Cannot load module './typed'. TypeScript needs esbuild")
    expect(fails("a.js", 'import("three");', nothing), "Unhandled promise rejection", "npm install three esbuild")
    if not esbuild:
        print("BUNDLER PASS without esbuild")
        raise SystemExit

    found = root / "bin"
    found.mkdir()
    (found / "esbuild").symlink_to(esbuild)
    source = """import { Modern } from "modern";
import { old, fail } from "@scope/old";
import { typed, type Named } from "./typed";
import { part } from "./part";
enum Kind { A = 3 }
const named: Named = { name: "typed" };
let frame: number = 0;
function setup(): void {
    console.log([Modern.value, old, typed(named), part, Kind.A].join(" ") + ".");
}
function draw(): void {
    if (++frame === 1) throw Error("in sketch");
    if (frame === 2) fail();
    of.exit();
}
"""
    text = run("a.ts", source, found)
    expect(text, "2 common typed part 3.", f"({folder}/a.ts:12)", f"({modules}/@scope/old/index.js:3)", f"({folder}/a.ts:13)")
    expect(run("a.js", 'import { Modern } from "./node_modules/modern/new.js"; console.log(Modern.value + ".");' + EXIT, found), "2.", absent=["error"])
    expect(fails("a.ts", "let a: number = ;", found), "esbuild failed", "a.ts:1:16")
    expect(fails("a.ts", "\n\nnull.x;", found), f"{folder}/a.ts:3")
    expect(fails("a.js", 'import "one/x"; import "@scope/two/y"; import "one";', found), "Could not resolve", f"Run this in {folder}:\n    npm install one @scope/two")
    expect(fails("a.js", 'import "native";', found), "Packages for Node do not work", absent=["npm install"])

    # Hot reload, and installing packages meanwhile.
    def sketch(name, extra=""):
        return f"""import {{ typed }} from "./typed";
{extra}
const [count, setCount] = useState(0);
setCount((n: number) => n + 1);
console.log(`{name} ${{typed({{ name: "value" }})}} ${{count()}}.`);
"""

    def install_esbuild():
        write(modules / ".bin/x", "")
        (modules / ".bin/esbuild").symlink_to(esbuild)
        write(modules / ".package-lock.json", "{}")

    def install_package():
        write(modules / "late/index.js", "exports.late = 'late package';")
        write(modules / ".package-lock.json", '{"late": 1}')

    write(folder / "typed.ts", "export const typed = (value: { name: string }): string => value.name;")
    write(folder / "b.ts", sketch("start"))
    steps = [
        (None, "TypeScript needs esbuild"),
        (install_esbuild, "start value 1."),
        (lambda: write(folder / "typed.ts", "export const typed = (value: { name: string }): string => value.name + '2';"), "start value2 2."),
        (lambda: write(folder / "typed.ts", "export const typed = ;"), "typed.ts:1:21"),
        (lambda: write(folder / "typed.ts", "export const typed = () => 'fixed';"), "start fixed 3."),
        (lambda: write(folder / "b.ts", sketch("more", 'import { late } from "late"; console.log(late);')), "npm install late"),
        (install_package, "late package"),
        (lambda: write(folder / "b.ts", sketch("again")), "again fixed"),
    ]
    app = subprocess.Popen([runtime, "-f", str(folder / "b.ts"), "--watch"], stdout=log.open("w"), stderr=subprocess.STDOUT, env=environment(nothing))
    try:
        for change, marker in steps:
            start = len(log.read_text())
            if change:
                change()
            wait(app, start if change else 0, marker)
    finally:
        app.kill()
        app.wait()
    left = list(temporary.glob("ofxChoc-*"))
    if left:
        raise SystemExit(f"Temporary folders are left: {left}")
print("BUNDLER PASS")
