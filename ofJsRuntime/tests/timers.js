// Run with ofJsRuntime -f ofJsRuntime/tests/timers.js
// Logs one expected error.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = f => { try { f(); } catch (e) { return e.message.includes("Invalid arguments"); } return false; };
const now = () => of.getSystemTimeMillis();
let order = [], frame = 0, updates = 0;

function update() { ++frame; }

setTimeout(() => order.push("top level"));

async function setup() {
    const begin = now();
    of.setFrameRate(60);

    for (const f of [() => setTimeout(), () => setTimeout("x", 1), () => setInterval(null, 1), () => setTimeout(() => {}, NaN), () => setTimeout(() => {}, "1"),
        () => setInterval(() => {}, Infinity), () => of.sleep(), () => of.sleep("1"), () => of.sleep(NaN)]) check(throws(f), `${f}`);
    for (const value of [undefined, null, 0, -1, 1e9, "a", {}]) { clearTimeout(value); clearInterval(value); }

    // Ordered by time, not by creation
    setTimeout((...a) => order.push(...a), 60, "c", "d");
    setTimeout(() => order.push("b"), 30);
    const last = setTimeout(() => order.push("last"), 90);
    setTimeout(() => order.push("a"), -5);
    const removed = setTimeout(() => order.push("removed"), 40);
    check(Number.isInteger(removed) && removed !== last && order.length === 0, "ids");
    clearTimeout(removed);
    clearTimeout(removed);
    check(await of.sleep(150) === undefined && now() - begin >= 149 && now() - begin < 600, `sleep ${now() - begin}`);
    check(order.join() === "top level,a,b,c,d,last", `order ${order}`);

    // One timer can remove another that is due in the same frame, and itself.
    order = [];
    const first = setTimeout(() => { order.push("first"); clearTimeout(second); }, 20);
    const second = setTimeout(() => order.push("second"), 20);
    let count = 0;
    const self = setInterval(() => { if (++count === 3) clearInterval(self); }, 10);
    setTimeout(() => { throw Error("expected error"); }, 20);
    setTimeout(() => order.push("after the error"), 20);
    await of.sleep(200);
    check(order.join() === "first,after the error" && count === 3 && first < second, `remove ${order} ${count}`);

    // New timers wait for the next frame.
    let start = frame, chain = 0;
    const next = () => { if (++chain < 5) setTimeout(next, 0); };
    next();
    while (chain < 5) await of.sleep(0);
    check(frame - start >= 3, `chain ${frame - start}`);

    // Once per frame
    start = frame;
    count = 0;
    let fast = setInterval(() => ++count, 0);
    await of.sleep(200);
    check(Math.abs(count - (frame - start)) <= 1 && count > 3, `each frame ${count} ${frame - start}`);
    clearInterval(fast);

    // Keeps its rhythm, and skips missed calls
    count = 0;
    const time = now();
    fast = setInterval(() => ++count, 50);
    await of.sleep(1020);
    check(count >= 18 && count <= 20, `rhythm ${count} in ${now() - time}`);
    count = 0;
    for (const end = now() + 300; now() < end;);
    await of.sleep(0);
    check(count <= 1, `slow frame ${count}`);
    clearInterval(fast);

    // Independent of the time of openFrameworks
    of.resetElapsedTimeCounter();
    await Promise.all([of.sleep(10), of.sleep(50), of.sleep(30)]);

    for (let i = 0; i < 10000; ++i) setTimeout(() => ++updates, i % 50);
    await of.sleep(300);
    check(updates === 10000, `many ${updates}`);
    setInterval(() => {}, 1); // must not keep the application open
    console.log("TIMERS PASS");
    of.exit();
}
setTimeout(() => check(false, "timeout"), 20000);
