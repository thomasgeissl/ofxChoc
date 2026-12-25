"""Run with python3 module_reload.py /path/to/ofJsRuntime on a graphical desktop."""
from pathlib import Path
import subprocess
import sys
import tempfile
import time

with tempfile.TemporaryDirectory() as directory:
    folder = Path(directory)
    log = folder / "log"
    main, part, added = folder / "main.js", folder / "lib/part.js", folder / "added.js"
    part.parent.mkdir()

    def sketch(name, extra=""):
        return f"""import {{ value }} from "./lib/part.js";
{extra}
const [count, setCount] = useState(0);
setCount(n => n + 1);
let drawn = false;
function draw() {{
    if (!drawn) console.log(`{name} ${{value}} ${{count()}}.`);
    drawn = true;
}}
"""

    def replace(path, text):  # like editors that write a new file
        new = path.with_suffix(".new")
        new.write_text(text)
        new.replace(path)

    part.write_text("export const value = 1;")
    main.write_text(sketch("main"))
    steps = [
        (None, "main 1 1."),
        (lambda: part.write_text("export const value = 2;"), "main 2 2."),
        (lambda: replace(part, "export const value = 3;"), "main 3 3."),
        (lambda: replace(part, "export const value = 4;"), "main 4 4."),
        (lambda: part.write_text("export const value = ;"), "part.js:1"),
        (lambda: part.write_text("export const value = 5;"), "main 5 5."),
        (lambda: main.write_text(sketch("new", 'import { more } from "./added.js"; console.log(more);')), "Cannot find module './added.js'"),
        (lambda: added.write_text("export const more = 'added file';"), "new 5 6."),
        (lambda: added.write_text("export const more = 'changed file';"), "changed file"),
        (lambda: main.write_text("function draw() { console.log('script'); }"), "script"),
        (lambda: main.write_text(sketch("module")), "module 5"),
    ]
    with log.open("w") as output:
        app = subprocess.Popen([sys.argv[1], "-f", str(main), "--watch"], stdout=output, stderr=subprocess.STDOUT)
        try:
            for change, marker in steps:
                start = len(log.read_text())
                if change:
                    change()
                deadline = time.monotonic() + 6
                while marker not in log.read_text()[start if change else 0:]:
                    if app.poll() is not None or time.monotonic() > deadline:
                        raise SystemExit(f"Missing {marker}\n{log.read_text()}")
                    time.sleep(0.05)
        finally:
            app.kill()
            app.wait()
print("MODULE RELOAD PASS")
