// Run with ofJsRuntime -f ofJsRuntime/tests/xml.js
// Works in a new folder in the data folder and removes it at the end. Logs expected errors.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = (f, text = "Invalid arguments") => { try { f(); } catch (e) { return e.message.includes(text); } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const names = list => list.map(item => item.getName()).join();
const { Xml, XmlAttribute, Parameter, ParameterGroup } = of;
const ROOT = `ofxChoc-xml-test-${Date.now()}`;
const at = name => `${ROOT}/${name}`;
const parse = text => { const xml = new Xml(); check(xml.parse(text), text); return xml; };

function reading() {
    const xml = parse(`<?xml version="1.0"?><!-- note --><app version="1.5" on="true"><size>12</size><item id="a">1.25</item><item id="b"/><big>4294967295</big><t>A &amp; &lt;B&gt; Grüße 👋</t><c><![CDATA[<raw>]]></c></app>`);
    const app = xml.getChild("app");
    check(app instanceof Xml && xml.getName() === "" && app.getName() === "app" && xml.getFirstChild().getName() === "app", "root");
    check(app.getChild("size").getIntValue() === 12 && app.getChild("item").getDoubleValue() === 1.25 && app.getChild("item").getFloatValue() === 1.25, "numbers");
    check(app.getChild("big").getUintValue() === 4294967295 && app.getChild("size").getBoolValue() === true, "unsigned and bool");
    check(app.getChild("t").getValue() === "A & <B> Grüße 👋" && app.getChild("c").getValue() === "<raw>" && app.getValue() === "", "text");
    check(app.getChild("t").getIntValue() === 0 && app.getChild("missing") === null && app.getChild("missing")?.getIntValue() === undefined, "missing");
    check(names(app.getChildren()) === "size,item,item,big,t,c" && app.getChildren("item").length === 2 && app.getChildren("x").length === 0, "children");
    check(app.getLastChild().getName() === "c" && app.getLastChild().getNextSibling() === null && app.getFirstChild().getPreviousSibling() === null, "ends");
    const item = app.getChild("item");
    check(item.getNextSibling("item").getAttribute("id").getValue() === "b" && item.getNextSibling("big") && item.getNextSibling("item").getPreviousSibling("item") && !item.getPreviousSibling("item"), "siblings");
    check(item.getParent().getName() === "app" && app.getParent().getParent() === null && app.getParent().getFirstChild().getName() === "app", "parents");
    check(app.getAttribute("version").getFloatValue() === 1.5 && app.getAttribute("version").getIntValue() === 1 && app.getAttribute("on").getBoolValue() && app.getAttribute("x") === null, "attributes");
    check(app.getFirstAttribute().getNextAttribute().getName() === "on" && app.getLastAttribute().getPreviousAttribute().getName() === "version" && app.getLastAttribute().getNextAttribute() === null && names(app.getAttributes()) === "version,on", "attribute list");
    const mixed = parse("<a>one<b/>two</a>").getFirstChild();
    check(mixed.getChildren().length === 3 && mixed.getFirstChild().getValue() === "one" && mixed.getLastChild().getValue() === "two", "mixed content");
}

function writing() {
    const xml = new Xml();
    check(xml.toString() === "" && xml.getFirstChild() === null, "empty");
    const app = xml.appendChild("app");
    app.appendChild("b").set(0.1);
    app.prependChild("a").set("x < y & \"z\" 👋");
    app.insertChildAfter("a2", app.getChild("a")).set(true);
    app.insertChildBefore("b0", app.getChild("b")).set(false);
    check(names(app.getChildren()) === "a,a2,b0,b" && app.getChild("a2").getValue() === "1" && app.getChild("b0").getBoolValue() === false && app.getChild("b").getDoubleValue() === 0.1, "insert");
    const id = app.setAttribute("id", 7);
    check(id instanceof XmlAttribute && id.getIntValue() === 7 && app.setAttribute("id", 1 / 3).getDoubleValue() === 1 / 3 && id.getValue() === String(1 / 3) && app.getAttributes().length === 1, "set attribute");
    check(app.prependAttribute("first").set("a\"<b>\n\t") instanceof XmlAttribute && app.appendAttribute("last").set(true).getValue() === "1" && names(app.getAttributes()) === "first,id,last", "add attributes");
    check(id.setName("key").getName() === "key" && id.setName("key") && app.getAttribute("id") === null && throws(() => id.setName("first"), "already has") && throws(() => app.appendAttribute("last"), "already has"), "attribute names");
    const copy = parse(xml.toString());
    check(copy.toString() === xml.toString() && copy.getFirstChild().getChild("a").getValue() === "x < y & \"z\" 👋" && copy.getFirstChild().getAttribute("first").getValue() === "a\"<b>\n\t", "round trip");
    check(parse(app.toString("  ")).toString() === xml.toString() && app.getChild("b").toString() === "<b>0.1</b>\n" && app.toString("  ").includes("\n  <a>") && !app.toString("").includes("\t"), "text of a node");
    check(app.setName("root") === app && xml.getChildren().length === 1 && xml.getChild("root").getChildren().length === 4, "rename the root");
    const outer = parse("<a><b/></a>").getFirstChild();
    check(outer.set("text").getValue() === "text" && outer.getChild("b") && outer.set("new").getValue() === "new" && outer.set("").getValue() === "", "value beside elements");
    check(app.set("a\uD800b").getValue() === "a\uFFFDb", "lone surrogate");
}

function copying() {
    const from = parse("<list><item n='1'/></list>"), to = new Xml().appendChild("target");
    const added = to.appendChild(from.getFirstChild().getChild("item"));
    added.setAttribute("n", 2);
    check(from.toString().includes('"1"') && to.toString().includes('"2"'), "copies");
    check(to.prependChild(from).getName() === "list" && names(to.getChildren()) === "list,item", "copies the root of a document");
    check(to.appendChild(to).getChildren().length === 2 && to.getChildren().length === 3, "copy into itself");
    check(throws(() => to.appendChild(new Xml()), "empty"), "empty document");
}

function removing() {
    const xml = parse("<a x='1' y='2'><b z='3'><c/></b><b/><d/></a>");
    const a = xml.getFirstChild(), b = a.getChild("b"), again = a.getChild("b"), c = b.getChild("c"), d = a.getChild("d"), z = b.getAttribute("z");
    check(!a.removeChild("x") && !a.removeChild(c) && !d.removeChild(b) && !a.removeChild(new Xml().appendChild("b")) && !xml.removeChild(xml), "not a child");
    check(throws(() => a.insertChildAfter("e", c), "not a child"), "insert beside another child");
    check(a.removeChild(b) && names(a.getChildren()) === "b,d", "remove");
    for (const f of [() => b.getName(), () => again.set("x"), () => c.getParent(), () => a.removeChild(b), () => a.appendChild(b), () => c.toString(), () => a.insertChildAfter("e", b)])
        check(throws(f, "was removed"), `removed ${f}`);
    check(throws(() => z.getValue(), "was removed") && throws(() => z.set(1), "was removed") && throws(() => a.removeAttribute(z), "was removed"), "removed attribute");
    for (let i = 0; i < 50; ++i) a.appendChild("new").setAttribute("i", i);
    check(throws(() => b.getName(), "was removed") && a.getChildren("new").length === 50, "reused memory");
    for (const child of a.getChildren("new")) check(a.removeChild(child), "remove in a loop");
    const x = a.getAttribute("x"), y = a.getAttribute("y");
    check(!d.removeAttribute(x) && a.removeAttribute(x) && throws(() => x.getNextAttribute(), "was removed") && a.removeAttribute("y") && throws(() => y.getValue(), "was removed") && !a.removeAttribute("y"), "remove attributes");

    const root = parse("<r><s/></r>"), r = root.getFirstChild(), s = r.getChild("s");
    check(root.clear() === root && root.getFirstChild() === null && r.getChild("s") && s.getParent().getName() === "r", "clear keeps the old document alive");
    check(root.parse("<q/>") && root.getFirstChild().getName() === "q" && r.getName() === "r", "parse replaces the document");
    s.destroy();
    check(throws(() => s.getName(), "destroyed") && r.getChild("s"), "destroy only releases the object");
    let inner = (() => parse("<keep><me>1</me></keep>").getFirstChild().getChild("me"))();
    check(inner.getValue() === "1" && inner.getParent().getName() === "keep", "a node keeps its document");
}

function searching() {
    const xml = parse("<a><i n='1'>x</i><g><i n='2'/></g><i n='3'/></a>");
    const numbers = list => list.map(i => i.getAttribute("n").getValue()).join("");
    check(numbers(xml.find("//i")) === "123" && numbers(xml.find("//i[@n > 1]")) === "23" && numbers(xml.find("a/i | a/g/i")) === "123" && numbers(xml.getFirstChild().find("i")) === "13", "find");
    check(xml.findFirst("//i").getValue() === "x" && xml.findFirst("//g/i").getAttribute("n").getIntValue() === 2 && xml.findFirst("//z") === null && xml.find("//z").length === 0, "find first");
    check(numbers(xml.find("//i[2]/preceding::i")) === "12" && xml.findFirst("//text()").getValue() === "x", "document order and text");
    check(throws(() => xml.find("//["), "") && throws(() => xml.findFirst("//["), "") && throws(() => xml.find("count(//i)"), "") && throws(() => xml.find("//@n"), "selects attributes"), "bad paths");
}

function files() {
    check(new of.Directory(ROOT).create(), "folder");
    const xml = parse("<a><b>Grüße 👋</b></a>"), read = new Xml();
    check(xml.save(at("ä.xml")) && read.load(at("ä.xml")) && read.toString() === xml.toString(), "save and load");
    check(of.stringFromFile(at("ä.xml")).startsWith("<?xml"), "declaration");
    check(xml.findFirst("a/b").save(at("b.xml")) && read.load(at("b.xml")) && read.getFirstChild().getName() === "b" && read.getFirstChild().getValue() === "Grüße 👋", "save a node");
    check(!read.load(at("missing.xml")) && !read.load(ROOT) && !read.load("") && !xml.save(at("no/folder.xml")) && !xml.save(ROOT), "bad files");
    check(!read.parse("<a><b></a>") && !read.parse("") && read.getFirstChild().getName() === "b", "a failure keeps the document");
}

function parameters() {
    const make = () => new ParameterGroup("my settings", new Parameter("size", 1.5, 0, 10), Parameter.int("count", 3, 0, 9), new Parameter("on", true),
        new Parameter("name", "Grüße <&> 👋"), new Parameter("color", new of.Color(1, 2, 3, 4)), new Parameter("point", new of.Vec2(1, 2)),
        new Parameter("space", new of.Vec3(1, 2, 3)), new Parameter("area", new of.Rect(1, 2, 3, 4)), new ParameterGroup("inner", new Parameter("deep", 0.1)));
    const change = g => {
        g.get("size").set(2.5); g.get("count").set(4); g.get("on").set(false); g.get("name").set("b"); g.get("color").set(new of.Color(9));
        g.get("point").set(new of.Vec2(9, 9)); g.get("space").set(new of.Vec3(9, 9, 9)); g.get("area").set(new of.Rect(9, 9, 9, 9)); g.get("inner").get("deep").set(9);
    };
    const group = make(), before = of.serialize(group), xml = new Xml();
    check(of.serialize(xml, group) === undefined && xml.findFirst("my_settings/inner/deep").getValue() === "0.1", "serialize");
    change(group);
    of.deserialize(xml, group);
    check(same(of.serialize(group), before), "deserialize");
    change(group);
    of.serialize(xml, group);
    check(xml.getChildren().length === 1 && xml.findFirst("//count").getValue() === "4" && xml.getFirstChild().getChildren().length === 9, "serialize again replaces values");
    xml.findFirst("//count").set("many");
    xml.findFirst("//size").set(3.5);
    of.deserialize(xml, group);
    check(group.get("count").get() === 4 && group.get("size").get() === 3.5, "a bad value does not stop the others");
    check(throws(() => of.serialize(new Xml(), new Parameter("1st", 1)), "not a valid XML name") && throws(() => of.serialize(xml, 3)) && throws(() => of.serialize(xml)) && throws(() => of.deserialize(xml, {})) && throws(() => of.serialize(3)), "invalid items");
    if (typeof ofx === "undefined" || !ofx.Panel) return;
    // The native functions use the same format.
    const values = () => new ParameterGroup("gui", new Parameter("size", 1.5, 0, 10), Parameter.int("count", 3, 0, 9), new Parameter("on", true), new Parameter("color", new of.Color(1, 2, 3, 4)));
    const native = values(), panel = new ofx.Panel(native, "unused.json"), other = values();
    native.get("size").set(7.5); native.get("on").set(false);
    check(panel.saveToFile(at("gui.xml")) && xml.load(at("gui.xml")), "panel saves XML");
    of.deserialize(xml, other);
    check(same(of.serialize(other), of.serialize(native)), "reads the file of a panel");
    other.get("count").set(8);
    of.serialize(xml, other);
    check(xml.save(at("gui.xml")) && panel.loadFromFile(at("gui.xml")) && native.get("count").get() === 8, "a panel reads the file");
}

function invalid() {
    const xml = new Xml(), a = xml.appendChild("a"), text = a.set("text").getFirstChild();
    for (const name of ["", "a b", "1a", "<a", "a>", "a/b", "a\0", 3, null, undefined])
        check(throws(() => a.appendChild(name)) && throws(() => a.setName(name)) && throws(() => a.setAttribute(name, 1)) && throws(() => a.insertChildAfter(name, text)) && throws(() => a.appendAttribute("ok").setName(name)) && a.removeAttribute("ok"), `name ${name}`);
    for (const name of ["ns:a", "_a-1.b", "größe", "名前"]) check(parse(a.appendChild(name).toString()).getFirstChild().getName() === name, name);
    for (const value of [NaN, Infinity, null, undefined, {}, "a\0b"]) check(throws(() => a.set(value)) && throws(() => a.setAttribute("v", value)), `value ${value}`);
    check(throws(() => xml.set("x"), "no value") && throws(() => xml.setName("x"), "Only elements") && throws(() => xml.setAttribute("x", 1), "Only elements") && throws(() => text.appendAttribute("x"), "Only elements") && throws(() => text.appendChild("x"), "Only elements") && throws(() => text.setName("x"), "Only elements"), "wrong kind of node");
    check(throws(() => new Xml(3)) && throws(() => new XmlAttribute()) && throws(() => xml.parse()) && throws(() => xml.load("a\0b")) && throws(() => xml.toString("x")) && throws(() => a.removeChild(3)) && throws(() => a.removeAttribute(a)), "arguments");
}

function many() {
    const xml = new Xml(), list = xml.appendChild("list");
    for (let i = 0; i < 20000; ++i) list.appendChild("i").set(i);
    const start = of.getElapsedTimeMillis();
    let sum = 0;
    for (const child of list.getChildren()) sum += child.getIntValue();
    check(sum === 199990000 && parse(xml.toString()).getFirstChild().getChildren().length === 20000, "large document");
    const children = list.getChildren();
    for (const child of children) list.removeChild(child);
    check(list.getFirstChild() === null && throws(() => children[5].getName(), "was removed"), "remove all");
    console.log(`20000 nodes: ${of.getElapsedTimeMillis() - start} ms`);
}

function setup() {
    try {
        for (const test of [reading, writing, copying, removing, searching, files, parameters, invalid, many]) test();
    } finally { new of.Directory(ROOT).remove(true); }
    console.log("XML PASS");
    of.exit();
}
