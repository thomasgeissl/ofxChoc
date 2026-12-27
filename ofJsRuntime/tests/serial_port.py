"""Run with python3 serial_port.py /path/to/ofJsRuntime on a graphical desktop (macOS or Linux)."""
import json
import os
from pathlib import Path
import pty
import select
import subprocess
import sys
import tempfile
import time

master, port = pty.openpty()  # stays in its default mode, with echo and line editing
os.set_blocking(master, False)
name = os.ttyname(port)
source = Path(__file__).with_name("serial.js").read_text()

with tempfile.TemporaryDirectory() as directory:
    path = Path(directory) / "serial.js"
    path.write_text(f"globalThis.PORT = {json.dumps(name)};\n{source}")
    with path.with_suffix(".log").open("w+") as output:
        # A process limit makes the test fail if setup() leaks connections.
        app = subprocess.Popen(["/bin/sh", "-c", 'ulimit -n 256; exec "$0" -f "$1"', sys.argv[1], str(path)],
                               stdout=output, stderr=subprocess.STDOUT)
        deadline = time.monotonic() + 60
        try:
            while app.poll() is None and time.monotonic() < deadline:
                if select.select([master], [], [], 0.05)[0]:
                    try:
                        os.write(master, os.read(master, 1024))
                    except BlockingIOError:
                        pass  # the test leaves data unread at its end
        finally:
            app.kill()
            app.wait()
        output.seek(0)
        log = output.read()
if app.returncode or "SERIAL PASS" not in log:
    raise SystemExit(log + f"\nfailed with code {app.returncode}")
print("SERIAL PASS")
