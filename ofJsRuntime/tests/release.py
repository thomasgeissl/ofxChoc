"""Run with python3 release.py ofJsRuntime-<platform>.zip on a graphical desktop with internet.

Checks that a release works without the files of the build. On Windows, OPENGL_FOLDER can name a folder
with opengl32.dll and libgallium_wgl.dll for computers without a graphics card."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

SKETCH = """
function check(value, label) { if (!value) { of.exit(1); throw Error(label); } }
function setup() {
    for (const type of [ofx.osc.Sender, ofx.network.UDP, ofx.midi.In]) check(typeof type === "function", "chocons");
    const response = of.loadURL("https://github.com/robots.txt");
    check(response.status === 200, `https: ${response.status} ${response.error}`);
    console.log("SETUP PASS");
}
function draw() {
    console.log(`frame ${of.getFrameNum()}`);
    of.drawCircle(50, 50, 20);
    if (of.getFrameNum() < 5) return;
    console.log("RELEASE PASS");
    of.exit();
}
"""


def run(*args, path=None):
    environment = dict(os.environ)
    if sys.platform == "win32":  # hides the libraries of MSYS2
        system = environment["SYSTEMROOT"]
        environment["PATH"] = os.pathsep.join([rf"{system}\System32", system] + ([path] if path else []))
        # Mesa would try Direct3D 12 first. This always renders on the processor, so it needs no graphics driver.
        environment.setdefault("GALLIUM_DRIVER", "llvmpipe")
    try:
        result = subprocess.run([str(program), *args], cwd=root, env=environment, timeout=60, stdin=subprocess.DEVNULL,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        log, code = result.stdout, result.returncode
    except subprocess.TimeoutExpired as error:
        log, code = error.stdout or b"", "timeout"
    log = log.decode(errors="replace")
    # The runners for macOS have no OpenGL. The app crashes at the first frame there, after setup().
    if sys.platform == "darwin" and "couldn't create GLFW window" in log and "SETUP PASS" in log:
        return "RELEASE PASS without a window"
    if code:
        raise SystemExit(f"{args} ended with {code}\n{log}")
    return log


with tempfile.TemporaryDirectory() as temporary:
    root = Path(temporary).resolve()
    release = root / "release"
    if sys.platform == "darwin":  # keeps permissions and signatures
        with zipfile.ZipFile(sys.argv[1]) as archive:
            hidden = [name for name in archive.namelist() if Path(name).name.startswith("._")]
        if hidden:
            raise SystemExit(f"Extended attributes in the archive: {hidden}")
        subprocess.run(["ditto", "-x", "-k", sys.argv[1], release], check=True)
        program = release / "ofJsRuntime.app/Contents/MacOS/ofJsRuntime"
        subprocess.run(["codesign", "--verify", "--deep", "--strict", release / "ofJsRuntime.app"], check=True)
    else:
        shutil.unpack_archive(sys.argv[1], release)
        program = release / ("bin/ofJsRuntime.exe" if sys.platform == "win32" else "ofJsRuntime")
        program.chmod(0o755)  # not kept by Python

    # Only starts if all libraries are there.
    run("--init", str(root / "sketch"))
    (root / "sketch/sketch.js").write_text(SKETCH)
    opengl = os.environ.get("OPENGL_FOLDER")
    if opengl:
        for name in ("opengl32.dll", "libgallium_wgl.dll"):
            shutil.copy(Path(opengl) / name, program.parent)
    log = run("-f", str(root / "sketch/sketch.js"), path=opengl)
    if "RELEASE PASS" not in log:
        raise SystemExit(log)
print("RELEASE PASS without a window" if "without a window" in log else "RELEASE PASS")
