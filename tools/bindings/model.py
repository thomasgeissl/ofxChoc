from dataclasses import dataclass


@dataclass
class Argument:
    """One public argument may occupy multiple primitive slots in the bridge."""
    ts: str
    check: str
    inputs: list[str]
    cpp: str
    local: str = ""  # C++ type that Arguments::read() of directCalls.h accepts
    choices: str = ""  # values of an enum
    value: str = "{}"  # C++ expression for the native argument, made from the local variable


def grouped(model):
    groups = {}
    for f in model:
        if not f["policy"].startswith("skip"):
            groups.setdefault(f["js"], []).append(f)
    return groups
