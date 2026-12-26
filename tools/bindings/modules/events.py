NAME = "Events"
HEADER = "events/ofEvents.h"
ENUMS = ("ofKey",)
PRELUDE = []
ALIASES = []
DIRECT = {}
EXTRA_TYPES = []


def policy(f):
    name = f["name"]
    if name.startswith(("ofRegister", "ofUnregister")):
        return "skip: the runtime calls the sketch callbacks"
    if name == "ofEvents":
        return "skip: native object"
    if name == "ofSendMessage" and "ofMessage" in f["signature"]:
        return "skip: covered by the string overload"
    return "generated"


def prepare(method, overloads, js):
    pass
