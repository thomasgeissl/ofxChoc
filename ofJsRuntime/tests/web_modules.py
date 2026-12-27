"""Run with python3 web_modules.py /path/to/ofJsRuntime on a graphical desktop. Starts a local HTTP server."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading

FILES = {
    "/pkg@1": 'export * from "/pkg@1/lib/main.js?target=x";\nexport { default } from "./pkg@1/lib/main.js?target=x";',
    "/pkg@1/lib/main.js?target=x": 'import { part } from "../parts/./part.js";\nexport default "default";\nexport const name = "one " + part, meta = import.meta;',
    "/pkg@1/parts/part.js": "// from 'nothing' import 'https://' from \"./missing.js\"\nexport const part = 'part';",
    "/throws.js": "\n\nthrow Error('from the web');",
    "/bare.js": "import 'three';",
    "/local.js": "import '/etc/hosts';",
    "/file.js": "import 'file:///etc/hosts';",
    "/insecure.js": "import 'http://example.com/a.js';",
    "/page.js": "<html>not a module</html>",
}
requests = []


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        requests.append(self.path)
        data = FILES.get(self.path)
        self.send_response(404 if data is None else 200)
        self.end_headers()
        self.wfile.write((data or "missing").encode())


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
WEB = f"http://127.0.0.1:{server.server_port}"

with tempfile.TemporaryDirectory() as directory:
    folder = Path(directory)
    sketch = folder / "sketch.js"

    def run(source, *options):
        sketch.write_text(source)
        requests.clear()
        result = subprocess.run([sys.argv[1], "-f", str(sketch), *options], capture_output=True, text=True, timeout=60,
                                env={**os.environ, "OFXCHOC_MODULES": str(folder / "modules")})
        return result.stdout + result.stderr

    def check(value, label, log):
        if not value:
            raise SystemExit(f"{label}\n{requests}\n{log}")

    good = f"""import value, {{ name, meta }} from "{WEB}/pkg@1";
async function setup() {{
    const again = await import("{WEB}/other/../pkg@1#part");
    console.log(value + " " + name + " " + meta.url + " " + (again.name === name) + " " + typeof meta.filename);
    of.exit();
}}"""
    expected = f"default one part {WEB}/pkg@1/lib/main.js?target=x true undefined"
    three = ["/pkg@1", "/pkg@1/lib/main.js?target=x", "/pkg@1/parts/part.js", "/pkg@1/parts/missing.js"]

    log = run(good)
    check(expected in log and requests == three, "download", log)
    log = run(good)
    check(expected in log and not requests, "second start without requests", log)
    log = run(good, "--reload")
    check(expected in log and requests == three, "reload", log)

    bad = f"""const paths = {["/missing.js", "/throws.js", "/bare.js", "/local.js", "/file.js", "/insecure.js", "/page.js"]};
async function setup() {{
    for (const path of paths) await import("{WEB}" + path).catch(e => console.log(path + ": " + e.message + " " + e.stack));
    for (const address of ["http://example.com/a.js", "https://", "https://user@example.com/a.js"]) await import(address).catch(e => console.log(address + ": " + e.message));
    console.log("DONE");
    of.exit();
}}"""
    for attempt in range(2):
        log = run(bad)
        for text in [f"/missing.js: Cannot load module {WEB}/missing.js: HTTP status 404", "/throws.js: from the web", f"{WEB}/throws.js:3",
                     f"/bare.js: Cannot find module 'three', imported by {WEB}/bare.js", f"/local.js: Cannot load module {WEB}/etc/hosts",
                     "/file.js: Cannot find module 'file:///etc/hosts'", "/insecure.js: Cannot import http://example.com/a.js, use https",
                     "/page.js: ", "http://example.com/a.js: Cannot import", "https://: Invalid address", "https://user@example.com/a.js: Invalid address", "DONE"]:
            check(text in log, f"missing {text}", log)
        # Broken modules are not kept.
        check("/page.js" in requests and "/missing.js" in requests and ("/throws.js" in requests) == (attempt == 0), "requests", log)

    server.shutdown()
    server.server_close()
    log = run(good)
    check(expected in log, "without a server", log)
    log = run(f'import("{WEB}/pkg@1").catch(e => {{ console.log(e.message); of.exit(); }});', "--reload")
    check("Cannot load module" in log, "reload without a server", log)
    log = run(good)
    check(expected in log, "a failed reload keeps the modules", log)
print("WEB MODULES PASS")
