"""Free functions of ofTexture.h and the OpenGL constants for textures."""
from modules.texture import CONSTANTS

NAME = "TextureSettings"
HEADER = "gl/ofTexture.h"
PRELUDE = []
ALIASES = [f"Object.assign(of, {{ {', '.join(f'{k}: {v}' for k, v in CONSTANTS.items())} }});"]
DIRECT = {}
EXTRA_TYPES = [f"  readonly {k}: {v};" for k, v in CONSTANTS.items()]


def policy(f):
    return "skip: deprecated" if f["deprecated"] else "generated"


def prepare(method, overloads, js):
    pass
