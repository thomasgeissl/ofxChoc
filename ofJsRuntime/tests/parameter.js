// Run with ofJsRuntime -f ofJsRuntime/tests/parameter.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = (f, text = "Invalid arguments") => { try { f(); } catch (e) { return e.message.includes(text); } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { Parameter, ParameterGroup } = of;

function types() {
    const samples = [
        ["float", 0.1, 5, "0.1"], ["bool", true, false, "1"], ["string", "Grüße 👋, a", "", "Grüße 👋, a"],
        ["vec2", new of.Vec2(1, 2.5), new of.Vec2(3, 4), "1, 2.5"], ["vec3", new of.Vec3(1, 2, 3), new of.Vec3(4, 5, 6), "1, 2, 3"],
        ["color", new of.Color(1, 2, 3, 4), new of.Color(5, 6, 7), "1, 2, 3, 4"], ["rect", new of.Rect(1, 2, 3, 4), new of.Rect(5, 6, 7, 8), "1, 2, 3, 4"]];
    for (const [type, a, b, text] of samples) {
        const p = new Parameter("p", a);
        check(p.valueType() === type && same(p.get(), a) && p.get().constructor === a.constructor && p.isInit() && same(p.getInit(), a), `${type} value`);
        check(p.toString() === text && p.set(b) === p && same(p.get(), b) && !p.isInit() && same(p.fromString(text).get(), a), `${type} text`);
        check(p.set(b).reInit().isInit() && same(p.get(), a) && same(p.setInit(b).getInit(), b) && same(p.setMin(b).setMax(a).getMin(), b) && same(p.getMax(), a), `${type} limits`);
        check(p.setWithoutEventNotifications(b).isInit() && p.isSerializable() && !p.isReadOnly() && !p.setSerializable(false).isSerializable(), `${type} flags`);
        check(throws(() => p.set(null)) && throws(() => p.set()) && throws(() => p.set({})) && throws(() => p.set(NaN)) && throws(() => p.trigger(), "without a value"), `${type} invalid`);
        for (const [other, value] of samples)
            if (other !== type && !(type === "vec2" && ["vec3", "rect"].includes(other)) && !(type === "vec3" && ["vec2", "rect"].includes(other)))
                check(throws(() => p.set(value)), `${type} rejects ${other}`);
    }
    check(new Parameter("a", { x: 1, y: 2 }).valueType() === "vec2" && new Parameter("a", { r: 1, g: 2, b: 300 }).get().b === 255, "plain objects");
    const vector = new Parameter("v", { x: 0.1, y: 1 / 3 });
    check(vector.toString() === "0.1, 0.33333334" && same(vector.get(), new Parameter("w", vector.get()).fromString(vector.toString()).get()), "32-bit text");
}

function numbers() {
    const p = new Parameter("radius", 20, 1, 100);
    check(p.getMin() === 1 && p.getMax() === 100 && p * 2 === 40 && p + 1 === 21 && p > 19 && `${p}` === "20", "number");
    check(p.set("size", 3).getName() === "size" && p.get() === 3 && p.set("size", 4, 2, 6).getMax() === 6 && p.isInit() && p.set(1e9).get() === 1e9, "set with name and limits");
    const i = Parameter.int("count", 5, 0, 10);
    check(i.valueType() === "int" && i.set(7).get() === 7 && i.getMax() === 10 && throws(() => i.set(1.5)) && throws(() => i.set(3e9)) && Parameter.int("zero").get() === 0, "int");
    check(throws(() => p.fromString("abc"), "Cannot read") && throws(() => p.fromString(""), "Cannot read") && throws(() => p.fromString("1, 2"), "Cannot read") && throws(() => i.fromString("1.5"), "Cannot read"), "bad number");
    check(throws(() => new Parameter("b", true).fromString("maybe"), "Cannot read") && throws(() => new Parameter("v", new of.Vec2()).fromString("1"), "Cannot read"), "bad text");
    check(p.get() === 1e9 && throws(() => new Parameter()) && throws(() => new Parameter(3)) && throws(() => new Parameter("a", 1, 2)) && throws(() => new Parameter("a", 1, "b", 2)) && throws(() => new Parameter("a", null)) && throws(() => new Parameter("a\0")), "invalid");
}

function listeners() {
    const p = new Parameter("a", 1), seen = [];
    const listen = (value, parameter) => seen.push(value, parameter === p);
    check(p.addListener(listen).getNumListeners() === 1 && p.set(2) && same(seen, [2, true]), "listener");
    check(p.set(2) && seen.length === 4 && p.setWithoutEventNotifications(3) && seen.length === 4 && p.disableEvents().set(4) && seen.length === 4 && p.enableEvents().set(5) && seen.length === 6, "notifications");
    check(p.removeListener(() => {}).getNumListeners() === 1 && p.removeListener(listen).getNumListeners() === 0 && p.set(6) && seen.length === 6 && throws(() => p.addListener(3)), "remove listener");

    // A listener may change the value, remove itself, fail or destroy the parameter.
    const order = [];
    const clamp = v => { order.push(v); if (v > 10) p.set(10); };
    const once = v => { order.push("once"); p.removeListener(once); };
    p.addListener(clamp).addListener(once).addListener(() => { throw Error("expected failure"); }).addListener(v => order.push(v));
    p.set(50);
    p.set(3);
    check(same(order, [50, "once", 10, 3, 3]) && p.get() === 3, "changes in listeners");
    const a = new Parameter("a", 0), b = new Parameter("b", 0);
    a.addListener(v => b.set(v + 1));
    b.addListener(v => a.set(v + 1));
    a.set(1);
    check(a.get() === 3 && b.get() === 2, "linked parameters");
    const gone = new Parameter("gone", 0);
    gone.addListener(() => gone.destroy()).addListener(() => order.push("no value"));
    gone.set(1);
    check(throws(() => gone.get(), "destroyed"), "destroyed in listener");

    let count = 0;
    const reset = new Parameter("reset"), press = value => { count++; check(value === undefined, "trigger value"); };
    check(reset.valueType() === "void" && reset.get() === undefined && reset.addListener(press).trigger() === reset && count === 1 && reset.toString() === "", "trigger");
    check(throws(() => reset.set(1)) && throws(() => reset.getMin(), "x") === false && reset.isInit() && !reset.isSerializable() && reset.getNumListeners() === 1, "no value");
    let depth = 0;
    const forever = new Parameter("forever");
    forever.addListener(() => { depth++; forever.trigger(); });
    forever.trigger();
    check(depth > 10 && p.set(1).get() === 1, "endless listener");
}

function groups() {
    const speed = new Parameter("speed", 3, 0, 10), color = new Parameter("fill color", new of.Color(1, 2, 3)), go = new Parameter("go");
    const inner = new ParameterGroup("inner", color, go), group = new ParameterGroup("settings", speed).add(inner);
    check(group.size() === 2 && group.getName() === "settings" && group.getName(1) === "inner" && group.getType(0) === "float" && group.getType(1) === "group" && group.valueType() === "group", "group");
    check(group.get("speed").set(4) && speed.get() === 4 && group.get(0).isReferenceTo(speed) && !group.get(0).isReferenceTo(color) && group.get("inner").isReferenceTo(inner), "references");
    check(group.get("none") === null && group.get(2) === null && group.get(-1) === null && !group.contains("none") && inner.contains("fill color") && inner.getPosition("fill_color") === 0 && group.getPosition("none") === -1, "missing");
    check(throws(() => group.get()) && throws(() => group.getName(2)) && throws(() => group.remove(2)) && throws(() => group.add(3)) && throws(() => new ParameterGroup("a", 3)), "invalid");
    check([...group].map(p => p.getName()).join() === "speed,inner" && same(color.getGroupHierarchyNames(), ["settings", "inner", "fill_color"]) && speed.getFirstParent().isReferenceTo(group), "hierarchy");
    check(throws(() => group.add(new Parameter("speed", 1)), "already") && throws(() => inner.add(new Parameter("fill_color", 1)), "already") && throws(() => new ParameterGroup("b", speed, speed), "already") && group.size() === 2, "equal names");
    check(throws(() => group.add(group), "contain itself") && throws(() => inner.add(group), "contain itself"), "cycle");
    check(throws(() => speed.setName("other"), "before adding") && throws(() => inner.setName("other"), "before adding") && speed.set("speed", 5).get() === 5, "rename");

    const seen = [], listen = (parameter, owner) => seen.push(parameter.getName(), parameter.get(), owner === group);
    group.addListener(listen);
    speed.set(6);
    color.set(new of.Color(9));
    go.trigger();
    check(seen.length === 9 && seen[1] === 6 && seen[3] === "fill color" && seen[4].r === 9 && seen[6] === "go" && seen[8], "group listener");
    check(!group.isInit() && group.reInit().isInit() && speed.get() === 3 && seen.length === 15, "reset the group");
    group.remove(speed);
    speed.set(8);
    check(seen.length === 15 && speed.getFirstParent() === null && same(speed.getGroupHierarchyNames(), ["speed"]) && speed.setName("free").getName() === "free", "removed parameter");
    check(group.remove(speed).size() === 1 && group.remove("none").size() === 1 && group.get("inner").clear() && inner.size() === 0 && color.getFirstParent() === null, "clear affects all references");
    check(group.remove(0).size() === 0 && group.removeListener(listen).add(speed).size() === 1 && speed.set(1) && seen.length === 15, "remove");
    const late = new ParameterGroup("late");
    let error = "";
    const add = () => { try { late.add(speed); } catch (e) { error = e.message; } };
    speed.addListener(add).set(2).removeListener(add);
    check(error.includes("outside of listeners") && late.size() === 0 && late.add(speed).size() === 1, "add in listener");
}

function json() {
    const make = () => new ParameterGroup("my settings", new Parameter("speed", 1 / 3), Parameter.int("count", 3), new Parameter("on", true),
        new Parameter("name", "x"), new Parameter("go"), new ParameterGroup("look", new Parameter("fill color", new of.Color(1, 2, 3)), new Parameter("area", new of.Rect(1, 2, 3, 4))),
        new Parameter("secret", 1).setSerializable(false));
    const a = make(), text = JSON.stringify(of.serialize(a));
    check(text === '{"my_settings":{"speed":"0.3333333333333333","count":"3","on":"1","name":"x","look":{"fill_color":"1, 2, 3, 255","area":"1, 2, 3, 4"}}}', text);
    const b = make();
    b.get("speed").set(9);
    b.get("look").get("area").set(new of.Rect());
    b.get("secret").set(2);
    of.deserialize(JSON.parse(text), b);
    check(JSON.stringify(of.serialize(b)) === text && b.get("secret").get() === 2, "round trip");
    of.deserialize({ my_settings: { speed: 7, count: "many", on: false, name: 5, look: null, secret: 5 } }, b);
    check(b.get("speed").get() === 7 && b.get("count").get() === 3 && !b.get("on").get() && b.get("name").get() === "x" && b.get("secret").get() === 2, "partial and invalid values");
    of.deserialize({}, b);
    check(same(of.serialize(new Parameter("one", 1)), { one: "1" }) && throws(() => of.serialize({})) && throws(() => of.deserialize(null, b)), "single parameter");
}

let kept;
function setup() {
    types();
    numbers();
    listeners();
    groups();
    json();
    for (let i = 0; i < 5000; ++i) new ParameterGroup("g", new Parameter("p", i)).get("p").get();
    // Only the group and its listener keep the parameter.
    kept = new ParameterGroup("kept", new Parameter("value", 1));
    kept.get("value").addListener(v => { kept.last = v; });
}

function draw() {
    kept.get("value").set(of.getFrameNum());
    check(kept.last === of.getFrameNum(), "kept listener");
    if (of.getFrameNum() < 5) return;
    console.log("PARAMETER PASS");
    of.exit();
}
