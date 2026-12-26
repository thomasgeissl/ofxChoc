"""Native object adapter for ofNode, the base class of of.Camera and of.EasyCam."""
from emitters import objects
from model import Argument

NAME = "Node"
TARGET = "of.Node"  # not a global, because sketches often define their own Node
CPP = "ofNode"
TS = "OfNode"
HEADER = "3d/ofNode.h"
CLASS = "ofNode"
VERTEX = "glm::vec3"
STORE = "ofxChocNodes::Store"  # shared by all nodes, so that any of them can be a parent
DIRECT = {
    "lookAt": """if (a.size == 3) {
    double x, y, z;
    if (!a.read(0, x) || !a.read(1, y) || !a.read(2, z)) return a.invalid("Node.lookAt");
    self.get().lookAt(glm::vec3(x, y, z));
    return a.undefined();
}""".split("\n"),
}
CLONE = False  # written by hand to keep the parent
INCLUDES = ("nodeStore.h",)
QUAT = objects.QUAT
ROTATIONS = ("rotateDeg", "rotateRad")

EXTRA_NATIVE = [
    *objects.register("_ofNode_clone", 1, ["return toJS(store.add(std::make_shared<ofNode>(object(store, v[0]))));"]),
    *objects.register("_ofNode_hasParent", 1, ["return toJS(object(store, v[0]).getParent() != nullptr);"]),
    *objects.register("_ofNode_setParent", 3, [
        "ofxChocNodes::setParent(object(store, v[0]), ofxChocNodes::find(store, v[1]), fromJS<bool>(v[2]));", "return {};"]),
]
PRIVATE = ("#parent;",)  # keeps the parent alive
CONSTRUCTOR = ("this.#parent = a[2];",)
EXTRA_JS = """    static idOf(node) { return node.#id; }
    clone() { return new of.Node(key, _ofNode_clone(this.#id), this.getParent()); }
    setParent(parent, maintainGlobalTransform = false) {
        if (!(parent instanceof Node) || typeof maintainGlobalTransform !== "boolean") throw new TypeError("Invalid arguments for Node.setParent");
        _ofNode_setParent(this.#id, parent.#id, maintainGlobalTransform);
        this.#parent = parent;
        return this;
    }
    getParent() { return _ofNode_hasParent(this.#id) ? this.#parent : null; }""".split("\n")
EXTRA_TYPES = ["  /** A copy with the same transform and parent. */",
               "  clone(): OfNode;",
               "  /** Follow another node or camera. With true, the global position, orientation and scale stay the same. */",
               "  setParent(parent: OfNode, maintainGlobalTransform?: boolean): this;",
               "  getParent(): OfNode | null;",
               "  lookAt(x: number, y: number, z: number): this;"]
EPILOGUE = ["globalThis._ofNode_id = Node.idOf;", "delete Node.idOf;", "globalThis._ofNode_key = key;"]

VECTOR = ("OfVec3", "asVec3", "return pointValue({});")
RESULTS = {
    "glm::vec3": VECTOR, "const glm::vec3 &": VECTOR,
    "glm::quat": (QUAT, None, 'const auto q = {};\nreturn choc::value::createObject("", "x", q.x, "y", q.y, "z", q.z, "w", q.w);'),
}
MATRIX = ("number[]", None, "const auto m = {};\nreturn choc::value::createArray(16, [&](uint32_t i) {{ return m[int(i / 4)][int(i % 4)]; }});")
RESULTS.update({"glm::mat4": MATRIX, "const glm::mat4 &": MATRIX})


def policy(f):
    name, sig = f["name"], f["signature"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name.startswith("operator") or f["js"] == "constructor" and "ofNode" in sig:
        return "skip: use clone()"
    if name in ("setParent", "getParent"):
        return "skip: written by hand to keep the parent alive"
    if name == "customDraw":
        return "skip: use transformGL() and restoreTransformGL()"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    if base == "ofNode":
        return Argument("OfNode", f"{var} instanceof of.Node", [f"_ofNode_id({var})"], f"ofxChocNodes::find(store, v[{offset}])",
                        "Object<ofNode>", value="{}.get()")
    if base == "glm::quat":
        return Argument(QUAT, f"quat({var})", [f"{var}.{k}" for k in "wxyz"],
                        f"ofxChocNodes::quaternion({', '.join(f'fromJS<float>(v[{offset + i}])' for i in range(4))})",
                        "Quaternion", value="ofxChocNodes::quaternion({})")
    if base == "glm::vec3" and param["name"] in ("v", "axis"):
        return Argument(objects.POINT, f"point({var})", [f"{var}.x", f"{var}.y", f"{var}.z ?? 0"],
                        f"ofxChocNodes::axis({', '.join(f'fromJS<float>(v[{offset + i}])' for i in range(3))})",
                        "Coordinates", value="ofxChocNodes::axis(glm::vec3({}))")
    return None


def prepare(name):
    if name == "lookAt":
        return ["if (a.length === 3 && a.every(Number.isFinite)) a = [{ x: a[0], y: a[1], z: a[2] }];"]
    return []


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    if f["name"].startswith("orbit"):
        # The native function sets the local orientation, but the global position.
        return ["if (o.getParent()) o.setGlobalOrientation(o.getOrientationQuat());"]
    return []


def expression(f, values):
    if f["name"] in ROTATIONS and len(f["params"]) == 4:
        angle, axis = values.split(", ", 1)
        return f"o.{f['name']}({angle}, ofxChocNodes::axis({axis}))"
    if f["name"] == "lookAt" and len(f["params"]) == 2:
        return f"ofxChocNodes::lookAt(o, {values})"
    return None


def render(module, model, enums):
    return objects.render(module, model, enums)
