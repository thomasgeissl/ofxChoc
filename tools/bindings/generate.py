"""Generate QuickJS bindings from Clang with the Python standard library."""
import argparse
import json
from pathlib import Path
import sys

from parser import declarations, class_members
from modules import math, graphics, graphics3d, utils, app_runner, color, polyline, mesh, path, pixels, image, texture, texture_settings, fbo, shader, font, unicode, alphabet, node, camera, easy_cam, video_player, video_grabber, sound_player, sound_stream, serial, vec2, vec3, rect, events, lighting, light, shadow, material, cube_map, files, file_path, file, directory, parameter, parameter_group, base_gui, gui_group, panel, gui, xml_attribute, xml, url_loader
from emitters.cpp import render
from emitters.typescript import replace_block

ROOT = Path(__file__).resolve().parents[2]
TYPES = ROOT / "examples-js/of.d.ts"
MODULES = {"math": math, "graphics": graphics, "graphics3d": graphics3d, "utils": utils,
           "appRunner": app_runner, "color": color, "polyline": polyline, "mesh": mesh, "path": path, "pixels": pixels,
           "image": image, "texture": texture, "textureSettings": texture_settings,
           "fbo": fbo, "shader": shader,
           "font": font, "unicode": unicode, "alphabet": alphabet,
           "node": node, "camera": camera, "easyCam": easy_cam,
           "videoPlayer": video_player, "videoGrabber": video_grabber,
           "soundPlayer": sound_player, "soundStream": sound_stream,
           "serial": serial,
           "vec2": vec2, "vec3": vec3, "rect": rect,
           "events": events,
           "lighting": lighting, "light": light, "shadow": shadow,
           "material": material, "cubeMap": cube_map,
           "files": files, "filePath": file_path, "file": file, "directory": directory,
           "parameter": parameter, "parameterGroup": parameter_group,
           "baseGui": base_gui, "guiGroup": gui_group, "panel": panel, "gui": gui,
           "xmlAttribute": xml_attribute, "xml": xml,
           "urlLoader": url_loader}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path, default=ROOT / "build")
    parser.add_argument("--clang", default="clang++")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--coverage", action="store_true")
    parser.add_argument("--json", type=Path)
    parser.add_argument("--module", choices=MODULES)
    opts = parser.parse_args()
    outputs = {}
    types = TYPES.read_text()
    report = []
    for key, module in MODULES.items():
        if opts.module and opts.module != key:
            continue
        enums = {}
        model = []
        for relative in (module.HEADER, *getattr(module, "EXTRA_HEADERS", ())):
            header = ROOT.parents[1] / ("" if relative.startswith("addons/") else "libs/openFrameworks") / relative
            args = (opts.build / "compile_commands.json", opts.clang, header)
            if hasattr(module, "CLASS"):
                functions = list(class_members(*args, enums, module.CLASS))
                for base in getattr(module, "INHERITED", ()):
                    names = {f["name"] for f in functions}
                    functions += [f for f in class_members(*args, enums, base) if f["name"] not in names]
            else:
                functions = list(declarations(*args, enums))
            if not functions:
                sys.exit(f"No declarations found in {header}")
            for f in functions:
                f["header"] = relative
            model.extend(functions)
        for f in model:
            f["policy"] = module.policy(f)
            f["module"] = key
        report.extend(model)
        count = sum(not f["policy"].startswith("skip") for f in model)
        print(f"{key}: {count}/{len(model)} signatures supported")
        if opts.coverage:
            for f in model:
                print(f["name"], f["signature"], "-", f["policy"])
            continue
        cpp, lines = getattr(module, "render", render)(module, model, enums)
        outputs[ROOT / f"src/ofBindings/0-12-1/generated{module.NAME}.h"] = cpp
        types = replace_block(types, module.NAME, lines)
    if opts.json:
        opts.json.write_text(json.dumps(report, indent=2)+"\n")
    outputs[TYPES] = types
    for path, data in outputs.items():
        if not path.exists() or path.read_text() != data:
            if opts.check:
                sys.exit(f"Out of date: {path}")
            path.write_text(data)


if __name__ == "__main__":
    main()
