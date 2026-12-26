// Run with dialogs.py. Logs one expected error if there is no program for dialogs.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = async f => { try { await f(); return false; } catch (e) { return e instanceof Error; } };
const { dialogs } = of;
const evil = "it's \"q\" `touch BAD1` $(touch BAD2) \\$(touch BAD3) \\ & <b> \n\t|; ü";
let frames = 0;
function update() { ++frames; }

async function setup() {
    try { await test(); } catch (e) { of.exit(1); throw e; }
}

async function test() {
    if (MODE === "none") {
        check(await dialogs.openFile() === null && await dialogs.confirm("?") === false, "without a program");
        check(await dialogs.message("x") === undefined, "message without a program");
        return finish();
    }
    // The answer of the program is the message, or the title of dialogs for files and colors.
    check(await dialogs.message(evil, { title: evil, icon: "error" }) === undefined, "message");
    check(await dialogs.confirm("yes") === true && await dialogs.confirm("no", { icon: "warning" }) === false, "confirm");
    check(await dialogs.prompt("text ü") === "ü", "prompt");
    check(await dialogs.prompt("empty") === "" && await dialogs.prompt("cancel", "a") === null, "empty text and cancel");
    check(await dialogs.prompt("default", evil.replace(/[\n\t]/g, "")) === evil.replace(/[\n\t]/g, ""), "unchanged text");
    check(await dialogs.prompt(evil, evil, { title: evil }) === null, "special characters");

    const file = `${FOLDER}/a b.txt`;
    check(await dialogs.openFile({ title: "one", filters: ["txt", "*.png", ".gif"], description: evil }) === file, "open");
    check(await dialogs.openFile({ title: evil, defaultPath: evil, filters: "txt" }) === null, "cancel");
    check((await dialogs.openFiles({ title: "two" })).join() === `${file},${FOLDER}/ü.txt`, "several files");
    check((await dialogs.openFiles({ title: "one" })).join() === file && await dialogs.openFiles() === null, "one of several files");
    check(await dialogs.saveFile({ title: "new", defaultPath: evil }) === `${FOLDER}/new.txt`, "save");
    check(await dialogs.openFolder({ title: "folder", defaultPath: "missing/folder" }) === FOLDER + "/", "folder");
    const color = await dialogs.pickColor({ r: 1, g: 2, b: 3, a: 4 }, { title: "color" });
    check(color instanceof of.Color && [color.r, color.g, color.b, color.a].join() === "1,2,3,4", `color ${color}`);

    for (const f of [() => dialogs.openFile({ filters: ["a b"] }), () => dialogs.openFile({ filters: ["$(x)"] }), () => dialogs.saveFile({ filters: [1] }),
        () => dialogs.openFile({ title: 1 }), () => dialogs.openFile({ filters: Array(50).fill("txt") }), () => dialogs.pickColor({ r: 1 }),
        () => dialogs.message("x", { icon: "x" })]) check(await throws(f), `${f}`);
    // Long texts must not overflow the commands of the library.
    const long = "x".repeat(5000);
    for (const kind of ["openFile", "openFiles", "saveFile", "openFolder"]) check(await dialogs[kind]({ title: long, defaultPath: long, description: long }) === null, kind);
    check(await dialogs.prompt(long, long, { title: long }) === null, "long text");

    // The sketch continues, and dialogs wait for each other.
    const order = [], before = frames;
    await Promise.all(["slow yes", "no"].map(text => dialogs.confirm(text).then(() => order.push(text))));
    check(order.join() === "slow yes,no" && frames - before > 10, `${order} after ${frames - before} frames`);
    finish();
}

function finish() {
    console.log("DIALOGS PASS");
    dialogs.confirm("hang"); // must not keep the application open
    of.sleep(200).then(() => of.exit());
}
