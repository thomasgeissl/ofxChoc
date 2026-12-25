// Run with ofJsRuntime -f ofJsRuntime/tests/modules.js
// Uses the files in the folder modules.
import Counter, { count, increase, saved, setSaved } from "./modules/counter.js";
import * as inner from "./modules/deep/inner";
import { a } from "./modules/a.js";

function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const [local] = useState("local");
let updated = false, late = () => "first";

export function update() { updated = true; }

async function setup() {
    check(count === 0 && inner.seen() === 0 && new Counter() instanceof Counter && a() === "abfunction", "imports");
    increase();
    inner.increase();
    // One module for both spellings
    check(count === 2 && inner.seen() === 2 && inner.counter.count === 2 && inner.counter.default === Counter, "shared module");
    check(saved() === 5 && local() === "local" && setSaved(6) === undefined && saved() === 6, "useState");
    check(import.meta.filename.endsWith("/tests/modules.js") && import.meta.dirname.endsWith("/tests") && import.meta.dirname === of.FilePath.getAbsolutePath(__dirname), `meta ${import.meta.dirname}`);
    check(inner.meta.dirname === `${import.meta.dirname}/modules/deep`, "meta of a module");
    check(this === undefined && typeof globalThis.local === "undefined" && globalThis.setup === setup && typeof globalThis.mousePressed === "undefined", "scope");

    const again = await import("./modules/counter.js");
    check(again.count === 2 && again.default === Counter, "import()");
    check((await import(`${import.meta.dirname}/modules/a.js`)).a === a, "absolute path");
    const error = async path => { try { await import(path); } catch (e) { return `${e.name} ${e.message} ${e.stack}`; } return ""; };
    const thrown = await error("./modules/throws.js");
    check(thrown.includes("expected on line 3") && thrown.includes("/modules/throws.js:3"), `error in a module: ${thrown}`);
    check((await error("./modules/throws.js")).includes("expected on line 3"), "again");
    const syntax = await error("./modules/syntax.js");
    check(syntax.startsWith("SyntaxError") && syntax.includes("/modules/syntax.js:2"), `syntax error: ${syntax}`);
    const missing = await error("./modules/imports-missing.js");
    check(missing.includes("Cannot find module './missing.js', imported by") && missing.includes("imports-missing.js"), `missing: ${missing}`);
    check((await error("no-package")).includes('Files need a path: "./no-package"') && (await error("./modules/deep")).includes("Cannot find") && (await error("")).includes("Cannot find module ''"), "bad names");
    check((await import("./modules/a.js")).a() === "abfunction", "modules still work after errors");
    try { undefined.x; } catch (e) { check(/tests\/modules\.js:\d+/.test(e.stack), `stack ${e.stack}`); }
    await of.sleep(50);
    ready = true;
}

let ready = false;
let draw = () => {
    if (!ready) return;
    check(updated, "exported callback");
    // Callbacks can be replaced
    draw = () => {
        console.log("MODULES PASS");
        of.exit();
    };
};
