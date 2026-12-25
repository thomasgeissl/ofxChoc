// Run with ofJsRuntime -f ofJsRuntime/tests/events.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}

const got = [];
let depth = 0;

function gotMessage(message) {
    got.push(message);
    if (message === "nested") of.sendMessage("inner");
    if (message === "throw") throw Error("expected test error");
    if (message === "forever") { depth++; of.sendMessage("forever"); }
}

function setup() {
    check(of.KEY_RETURN === 13 && of.KEY_ESC === 27 && of.KEY_F1 === 0xe000 && of.KEY_INSERT === 0xe014, "keys");
    check(of.KEY_COMMAND === of.KEY_SUPER && of.KEY_RIGHT_COMMAND === 0xe67, "key aliases");
    check(of.MOUSE_BUTTON_LEFT === 0 && of.MOUSE_BUTTON_MIDDLE === 1 && of.MOUSE_BUTTON_RIGHT === 2 && of.MOUSE_BUTTON_LAST === 7, "buttons");
    check([of.getMouseX(), of.getMouseY(), of.getPreviousMouseX(), of.getPreviousMouseY()].every(Number.isInteger), "mouse");
    check(typeof of.getKeyPressed() === "boolean" && typeof of.getKeyPressed(of.KEY_SHIFT) === "boolean", "key query");
    check(typeof of.getMousePressed() === "boolean" && of.getMousePressed(of.MOUSE_BUTTON_8) === false, "button query");
    check(of.getKeyPressed(12345) === false && of.getKeyPressed(undefined) === of.getKeyPressed(), "defaults");
    for (const bad of [() => of.getKeyPressed("a"), () => of.getMousePressed(NaN), () => of.getMouseX(1),
                       () => of.sendMessage(), () => of.sendMessage(1)]) {
        let rejected = false;
        try { bad(); } catch (e) { rejected = e instanceof TypeError; }
        check(rejected, "invalid argument");
    }
    of.sendMessage("too early");
}

function draw() {
    if (of.getFrameNum() < 3) return;
    check(got.length === 0, "messages wait for setup");
    const text = 'quotes " \' ` ${1} \\ line\nbreak \u2028 ü 日本 🎈';
    for (const message of ["", text, "nested"]) of.sendMessage(message);
    check(got.join("|") === ["", text, "nested", "inner"].join("|"), "messages");
    of.sendMessage("throw");
    check(got.pop() === "throw", "a failing callback does not stop the sender");
    of.sendMessage("forever");
    check(depth > 1, "recursion stops");
    of.exit();
}

function exit() {
    console.log("EVENTS PASS");
}
