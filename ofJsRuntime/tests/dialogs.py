"""Run with python3 dialogs.py /path/to/ofJsRuntime on a graphical desktop of macOS or Linux.

Replaces the programs for dialogs, so that nothing appears except for the window of the runtime."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

PROGRAM = """#!{python}
import sys, time
from pathlib import Path
KIND, FOLDER = {kind!r}, {folder!r}
arguments = sys.argv[1:]
if arguments and arguments[0] in ("--version", "-v"):
    print(3.44 if KIND == "zenity" else "kdialog 22.04")
    sys.exit()
everything = "\\n".join(arguments)
with Path(FOLDER, "calls").open("a") as calls:
    calls.write(repr(arguments) + "\\n")
if KIND == "osascript":
    if "system version" in everything:
        print("15.0")
        sys.exit()
    import subprocess
    result = subprocess.run(["/usr/bin/osacompile", "-o", FOLDER + "/x.scpt", *arguments], capture_output=True, text=True)
    if result.returncode:
        Path(FOLDER, "BAD syntax").write_text(repr(arguments) + result.stderr)

def has(text):  # as a whole argument or string
    return any(form in everything for form in (f'"{{text}}"', f"={{text}}\\n", f"\\n{{text}}\\n")) or everything.endswith(("=" + text, "\\n" + text))

if has("hang"):
    time.sleep(3)
if has("slow yes"):
    time.sleep(0.5)
files = [FOLDER + "/a b.txt", FOLDER + "/\\u00fc.txt"]
prefix = "1" if KIND == "osascript" else ""  # added by the script itself
default = next((a.split("=", 1)[1] for a in arguments if a.startswith("--entry-text=")), None)
if KIND == "kdialog" and "--inputbox" in arguments:
    default = arguments[arguments.index("--inputbox") + 2]
if KIND == "osascript" and "default answer" in everything:
    default = everything.split('default answer "')[1].split('" ')[0].replace("\\\\\\\\", "\\\\")
answers = {{"yes": "1", "slow yes": "1", "text \\u00fc": prefix + "\\u00fc", "empty": prefix, "default": prefix + (default or ""),
           "one": files[0], "two": ("\\n" if KIND == "kdialog" else "|").join(files), "new": FOLDER + "/new.txt", "folder": FOLDER + "/",
           "color": "257 514 771" if KIND == "osascript" else "#010203"}}
if "choose color" in everything:  # has no title
    answers = {{"": answers["color"]}}
    print(answers[""])
    sys.exit()
for text, answer in answers.items():
    if has(text):
        print(answer)
        sys.exit()
if KIND == "osascript":
    print("" if "POSIX path" in everything else 0)
sys.exit(1)
"""


def run(program, kind):
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory).resolve()
        programs = folder / "programs"
        programs.mkdir()
        for name in ("a b.txt", "ü.txt"):
            (folder / name).touch()
        # Only these programs, because real ones would open dialogs
        for name in ("sh", "uname", "cat", "cut", "sed", "grep", "sleep", "touch"):
            (programs / name).symlink_to(shutil.which(name))
        if kind != "none":
            (programs / kind).write_text(PROGRAM.format(python=sys.executable, kind=kind, folder=str(folder)))
            (programs / kind).chmod(0o755)
        script = folder / "dialogs.js"
        source = Path(__file__).with_name("dialogs.js").read_text()
        script.write_text(f"globalThis.MODE = {json.dumps(kind)}; globalThis.FOLDER = {json.dumps(str(folder))};\n{source}")
        environment = {**os.environ, "PATH": str(programs), "DISPLAY": os.environ.get("DISPLAY", ":0")}
        environment.pop("SSH_TTY", None)
        try:
            result = subprocess.run([program, "-f", str(script)], env=environment, cwd=folder, timeout=60, stdin=subprocess.DEVNULL,
                                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            log, code = result.stdout, result.returncode
        except subprocess.TimeoutExpired as error:
            log, code = (error.stdout or b"").decode(errors="replace"), "timeout"
        bad = [f"{path.name}: {path.read_text()}" for path in folder.glob("BAD*")]
        if code or bad or "DIALOGS PASS" not in log:
            calls = folder / "calls"
            raise SystemExit(f"{kind} failed with {code}\n{log}\n{bad}\n{calls.read_text()[-3000:] if calls.exists() else ''}")
        print(f"{kind} passed")


for kind in (["osascript"] if sys.platform == "darwin" else []) + ["zenity", "kdialog", "none"]:
    run(str(Path(sys.argv[1]).resolve()), kind)
print("DIALOGS PASS")
