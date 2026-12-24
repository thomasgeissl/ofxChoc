from dataclasses import dataclass


@dataclass
class Argument:
    """One public argument may occupy multiple primitive slots in the bridge."""
    ts: str
    check: str
    inputs: list[str]
    cpp: str


def grouped(model):
    groups = {}
    for f in model:
        if not f["policy"].startswith("skip"):
            groups.setdefault(f["js"], []).append(f)
    return groups
