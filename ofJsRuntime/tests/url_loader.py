"""Run with python3 url_loader.py /path/to/ofJsRuntime on a graphical desktop. Starts a local HTTP server."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time

counts = {}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def reply(self, status, data=b"", **headers):
        self.send_response(status)
        for key, value in {"Content-Length": len(data), **headers}.items():
            self.send_header(key.replace("_", "-"), str(value))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def body(self):
        return self.rfile.read(int(self.headers.get("Content-Length", 0)))

    def handle_any(self):
        body = self.body()
        counts[self.path] = counts.get(self.path, 0) + 1
        if self.path == "/text":
            self.reply(200, "Grüße 👋\0end".encode())
        elif self.path == "/json":
            self.reply(200, b'{"list": [1, 2]}')
        elif self.path == "/bytes":
            self.reply(200, bytes(range(256)))
        elif self.path == "/empty":
            self.reply(204)
        elif self.path == "/large":
            self.reply(200, b"0123456789abcdef" * (1 << 18))
        elif self.path == "/redirect":
            self.reply(302, Location="/json")
        elif self.path.startswith("/slow"):
            time.sleep(0.7)
            self.reply(200, self.path.encode())
        elif self.path == "/hang":
            time.sleep(20)
        elif self.path == "/drop":  # half of the promised data
            self.send_response(200)
            self.send_header("Content-Length", "100")
            self.end_headers()
            self.wfile.write(b"x" * 50)
            self.close_connection = True
        elif self.path == "/counts":
            self.reply(200, json.dumps(counts).encode())
        elif self.path == "/echo":
            headers = {key.lower(): value for key, value in self.headers.items()}
            self.reply(200, json.dumps({"method": self.command, "headers": headers, "size": len(body), "sum": sum(body),
                                        "text": body[:100].decode("utf-8", "replace")}).encode())
        else:
            self.reply(404, b"not here")

    do_GET = do_POST = do_HEAD = handle_any


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
server.daemon_threads = True
threading.Thread(target=server.serve_forever, daemon=True).start()
source = Path(__file__).with_name("url_loader.js").read_text()

with tempfile.TemporaryDirectory() as directory:
    path = Path(directory) / "url_loader.js"
    path.write_text(f"globalThis.SERVER = 'http://127.0.0.1:{server.server_port}';\n{source}")
    with path.with_suffix(".log").open("w+") as output:
        app = subprocess.Popen([sys.argv[1], "-f", str(path)], stdout=output, stderr=subprocess.STDOUT)
        try:
            while app.poll() is None and "URL LOADER PASS" not in path.with_suffix(".log").read_text():
                time.sleep(0.05)
            # A request that never ends must not keep the application open.
            app.wait(5)
        except subprocess.TimeoutExpired:
            pass
        finally:
            running = app.poll() is None
            app.kill()
            app.wait()
        output.seek(0)
        log = output.read()
if running or app.returncode or "URL LOADER PASS" not in log:
    raise SystemExit(log + f"\nfailed with code {app.returncode}{', still running' if running else ''}")
print("URL LOADER PASS")
