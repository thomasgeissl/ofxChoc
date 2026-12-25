// Run with ofJsRuntime -f ofJsRuntime/tests/promise.js
// Logs expected errors: three unhandled rejections.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const order = [];
const log = value => order.push(value);

Promise.resolve().then(() => log("top level"));
log("script");

async function setup() {
    check(order.join() === "script,top level", `after the script: ${order}`);
    log("setup");
    await null;
    log("awaited");
    check(await new Promise(resolve => { release = resolve; }) === 42, "value");
    log("released");

    // Handled rejections are not logged.
    let caught = "";
    try { await Promise.reject(Error("a")); } catch (e) { caught += e.message; }
    try { await (async () => { await null; throw Error("b"); })(); } catch (e) { caught += e.message; }
    await Promise.reject(Error("c")).catch(e => { caught += e.message; });
    const late = Promise.reject(Error("d"));
    await null;
    await late.catch(e => { caught += e.message; });
    const results = await Promise.allSettled([Promise.reject(Error("e")), 1]);
    check(caught === "abcd" && results[0].reason.message === "e" && results[1].value === 1, `caught ${caught}`);

    let count = 0;
    for await (const i of (async function* () { for (let i = 0; i < 100; ++i) yield i; })()) count += i;
    check(count === 4950, "async generator");

    // Promises wait until the outer call has ended, also if C++ calls a function in between.
    const parameter = new of.Parameter("p", 1);
    const calls = [];
    parameter.addListener(async value => {
        calls.push(value);
        await null;
        calls.push("later");
    });
    parameter.set(2);
    calls.push("after");
    await null;
    check(calls.join() === "2,after,later", `listener ${calls}`);

    // Native objects stay alive while a function waits.
    const pixels = new of.Pixels();
    pixels.allocate(2, 2, 4);
    await new Promise(resolve => { release = resolve; });
    check(pixels.getWidth() === 2, "object");

    (async () => { throw Error("expected 1"); })();
    Promise.reject("expected 2");
    Promise.reject(Object.create(null)); // has no text
    done = true;
}

let release = null, done = false, frames = 0;
function update() {
    if (release && ++frames % 3 === 0) {
        const f = release;
        release = null;
        f(42);
        log("update");
    }
}

async function draw() {
    if (done) {
        check(order.slice(0, 6).join() === "script,top level,setup,awaited,update,released", `order ${order}`);
        done = false;
        console.log("PROMISE PASS");
        await null;
        of.exit();
    } else if (of.getElapsedTimef() > 20) check(false, `timeout, ${order}`);
}
