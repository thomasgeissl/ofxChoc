// Run with ofJsRuntime -f ofJsRuntime/tests/gui.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = (f, text = "Invalid arguments") => { try { f(); } catch (e) { return e.message.includes(text); } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { Parameter, ParameterGroup } = of;
const { Panel, GuiGroup, BaseGui } = ofx;
const JSON_FILE = "ofxChoc-gui-test.json", XML_FILE = "ofxChoc-gui-test.xml";

function createAll(name) {
    const inner = new ParameterGroup("inner", new Parameter("depth", 3, 0, 10));
    return new ParameterGroup(name, new Parameter("radius", 20, 1, 100), Parameter.int("sides", 5, 3, 12), Parameter.int("endless", 5),
        new Parameter("filled", true), new Parameter("title", "Grüße"), new Parameter("reset"), new Parameter("point", new of.Vec2(0.2, 0.4)),
        new Parameter("position", new of.Vec3(0.1, 0.2, 0.3)), new Parameter("color", new of.Color(255, 128, 0)),
        new Parameter("area", new of.Rect(0.1, 0.2, 0.3, 0.4)), inner);
}

function panels() {
    const empty = new Panel();
    check(empty.getName() === "" && empty.getNumControls() === 0 && same(empty.getPosition(), new of.Vec3(10, 10, 0)) && empty.getWidth() === 200, "defaults");
    check(empty instanceof GuiGroup && empty instanceof BaseGui && empty.getParent() === null && empty.setName("a b").getName() === "a b", "classes");
    const group = createAll("all");
    const panel = new Panel(group, JSON_FILE, 30, 40);
    check(panel.getName() === "all" && panel.getNumControls() === 11 && same(panel.getControlNames(), [...group].map(p => p.getName())), "controls");
    check(panel.getParameter().isReferenceTo(group) && panel.getPosition().x === 30 && panel.getPosition().y === 40, "group");
    check([...group].every((p, i) => panel.getControl(i).getParameter().isReferenceTo(p) && panel.getControl(p.getName()).getName() === p.getName()), "parameters of controls");
    check(panel.getControl("none") === null && panel.getControl(11) === null && throws(() => panel.getControl(-1)) && throws(() => panel.getControl()), "missing controls");

    const slider = panel.getControl("radius"), inner = panel.getControl("inner"), color = panel.getControl("color");
    check(!(slider instanceof GuiGroup) && inner instanceof GuiGroup && !(inner instanceof Panel) && color instanceof GuiGroup, "classes of controls");
    check(slider.getParent() instanceof Panel && slider.getParent().getName() === "all" && inner.getControl(0).getParent().getName() === "inner", "parents");
    check(same(color.getControlNames(), ["r", "g", "b", "a", "color"]) && color.getControl(0).getParameter() === null && same(color.getParameter().get(), new of.Color(255, 128, 0)), "parts of a color");
    check(throws(() => color.add(new Parameter("a", 1)), "single Parameter") && throws(() => inner.clear(), "Only a Panel") && throws(() => slider.setName("a"), "before adding"), "controls that cannot change");
    check(throws(() => new BaseGui()) && throws(() => new GuiGroup()) && throws(() => new Panel(3)) && throws(() => new Panel("a", "a.txt")) && throws(() => new Panel("a", "a.json", NaN)) && throws(() => new Panel("a\0")), "invalid panels");
    panel.destroy();
    check(slider.getName() === "radius" && throws(() => panel.getName(), "destroyed") && slider.getParent().getNumControls() === 11, "control keeps its panel");
}

function adding() {
    const group = new ParameterGroup("shared", new Parameter("a", 1)), panel = new Panel(group);
    const b = new Parameter("b", 2);
    check(panel.add(b, new Parameter("c", true)) === panel && panel.getNumControls() === 3 && group.size() === 3 && group.get("b").isReferenceTo(b), "add to the shared group");
    check(throws(() => panel.add(new Parameter("b", 3)), "already has") && throws(() => panel.add(group), "cannot contain itself") && throws(() => panel.add(3)) && throws(() => panel.add("a")), "invalid add");
    check(panel.getNumControls() === 3 && group.size() === 3, "failed add changes nothing");
    panel.addLabel(new Parameter("label", "text")).addInputField(new Parameter("field", 1), Parameter.int("whole", 1), new Parameter("text", "")).addColorPicker(new Parameter("picker", new of.Color(1, 2, 3)));
    check(panel.getNumControls() === 8 && panel.getControl("picker").getHeight() > 100 && throws(() => panel.addLabel(b)) === false, "other controls");
    check(throws(() => panel.addLabel(new Parameter("x", 1)), "string") && throws(() => panel.addInputField(new Parameter("x", true)), "number or string") && throws(() => panel.addColorPicker(new Parameter("x", 1)), "color") && throws(() => panel.addLabel(group)), "wrong types");
    check(panel.getNumControls() === 8 && group.size() === 8, "wrong types change nothing");

    const inner = new ParameterGroup("inner");
    panel.add(inner).getControl("inner").add(new Parameter("deep", 1));
    check(inner.size() === 1 && panel.getControl("inner").getNumControls() === 1, "add to an inner group");

    // Panels do not cut the link between a group and its parent.
    let changes = 0;
    group.addListener(p => { ++changes; });
    inner.get("deep").set(2);
    b.set(3);
    check(changes === 2, "listeners of the group");
    const outer = createAll("outer"), second = new Panel(outer);
    outer.addListener(() => { ++changes; });
    outer.get("inner").get("depth").set(5);
    check(changes === 3 && same(outer.get("inner").getGroupHierarchyNames(), ["outer", "inner"]), "listeners of inner groups");

    check(panel.clear().getNumControls() === 0 && panel.getName() === "shared" && group.size() === 9 && panel.add(new Parameter("b", 1)).getNumControls() === 1 && group.size() === 9, "clear");
    check(second.setup("other").getNumControls() === 0 && second.getName() === "other" && outer.size() === 11 && second.setup(outer, XML_FILE, 1, 2).getNumControls() === 11 && second.getPosition().x === 1, "setup");
    check(second.setup(second.getParameter()).getNumControls() === 11 && throws(() => second.setup(1)), "setup with its own group");
    const listener = new Parameter("listener", 0);
    const small = new ParameterGroup("small", listener);
    let errors = 0;
    listener.addListener(() => { errors += throws(() => second.add(new Parameter("new", 1)), "outside of listeners"); second.setup(small); });
    listener.set(1);
    check(errors === 1 && second.getNumControls() === 1, "changes in listeners");
    for (let i = 0; i < 2000; ++i) new Panel("temporary").add(new Parameter("a", i));
}

function layout() {
    const panel = new Panel(createAll("layout")).maximizeAll(); // colors start minimized
    const height = panel.getHeight();
    check(panel.minimize().isMinimized() && panel.getHeight() < 30 && !panel.maximize().isMinimized() && panel.getHeight() === height, "minimize");
    check(panel.minimizeAll().getHeight() < height && panel.getControl("inner").isMinimized() && !panel.isMinimized() && panel.maximizeAll().getHeight() === height, "minimize all");
    check(panel.isHeaderEnabled() && !panel.disableHeader().isHeaderEnabled() && panel.getHeight() < height && panel.enableHeader().getHeight() === height, "header");
    check(panel.setWidthElements(300).getWidth() === 300 && panel.getControl(0).getWidth() === 300 && panel.setSize(250, 10).getWidth() === 250 && panel.getHeight() === height, "width");
    const y = panel.getControl(0).getPosition().y;
    check(panel.setPosition(50, 60).getControl(0).getPosition().y === y + 50 && panel.setPosition({ x: 1, y: 2 }).getShape().x === 1 && panel.setShape(5, 6, 220, 10).getShape().width === 220 && panel.setShape(new of.Rect(7, 8, 230, 1)).getPosition().x === 7, "position");
    check(throws(() => panel.setPosition(NaN, 1)) && throws(() => panel.setSize(0, 10)) && throws(() => panel.setWidthElements(-1)), "invalid layout");
    const red = new of.Color(255, 0, 0, 100);
    for (const name of ["HeaderBackgroundColor", "BackgroundColor", "BorderColor", "TextColor", "FillColor"])
        check(same(panel[`set${name}`](red)[`get${name}`](), red) && throws(() => panel[`set${name}`](3)), name);
}

function files() {
    const group = createAll("files"), panel = new Panel(group);
    const before = of.serialize(group);
    for (const file of [JSON_FILE, XML_FILE]) {
        of.File.removeFile(file);
        check(!panel.loadFromFile(file) && panel.saveToFile(file) === true, `save ${file}`);
        const xml = file === XML_FILE;
        group.get("radius").set(99);
        group.get("title").set("");
        group.get("color").set(new of.Color(0));
        group.get("inner").get("depth").set(9);
        if (!xml) group.get("area").set(new of.Rect(9, 9, 9, 9));
        check(panel.loadFromFile(file) === true, `load ${file}`);
        // The native XML functions cannot read rectangles.
        if (xml) group.get("area").set(new of.Rect(0.1, 0.2, 0.3, 0.4));
        check(same(of.serialize(group), before), `values of ${file}: ${JSON.stringify(of.serialize(group))}`);
    }
    check(panel.getControl("inner").saveToFile(JSON_FILE) && same(JSON.parse(of.stringFromFile(JSON_FILE)), { inner: { depth: "3" } }), "save one group");
    for (const text of ["", "{", "3", "null"]) check(of.bufferToFile(JSON_FILE, text) && !panel.loadFromFile(JSON_FILE), "broken JSON");
    check(of.bufferToFile(XML_FILE, "<a") && !panel.loadFromFile(XML_FILE) && !panel.saveToFile(XML_FILE), "broken XML");
    check(!panel.saveToFile("/dev/null/a.json") && !panel.saveToFile("/dev/null/a.xml") && throws(() => panel.saveToFile("a.txt")) && throws(() => panel.loadFromFile()) && !panel.getControl("color").getControl(0).saveToFile(JSON_FILE), "invalid files");
    of.File.removeFile(JSON_FILE);
    of.File.removeFile(XML_FILE);
}

function settings() {
    const red = new of.Color(200, 0, 0);
    for (const name of ["Header", "Background", "Border", "Text", "Fill"]) {
        ofx[`guiSet${name}Color`](red);
        check(throws(() => ofx[`guiSet${name}Color`](3)) && throws(() => ofx[`guiSet${name}Color`]({ r: 1, g: 2, b: 300 })), `${name} color`);
    }
    check(same(new Panel().getTextColor(), red) && same(new Panel().getHeaderBackgroundColor(), red), "default colors");
    ofx.guiSetDefaultWidth(320);
    ofx.guiSetDefaultHeight(40);
    ofx.guiSetTextPadding(10);
    check(new Panel().getWidth() === 320 && new Panel().add(new Parameter("a", 1)).getControl(0).getHeight() === 40 && throws(() => ofx.guiSetDefaultWidth(0)) && throws(() => ofx.guiSetTextPadding(-1)), "default size");
    ofx.guiEnableHiResDisplay();
    check(BaseGui.isHiDpiEnabled() && new Panel().getWidth() === 400, "high resolution");
    ofx.guiDisableHiResDisplay();
    check(!BaseGui.isHiDpiEnabled() && new Panel().getWidth() === 200, "low resolution");
    ofx.guiSetDefaultEventsPriority(ofx.EVENT_ORDER_AFTER_APP);
    new Panel().destroy();
    ofx.guiSetDefaultEventsPriority(ofx.EVENT_ORDER_BEFORE_APP);
    check(throws(() => ofx.guiSetDefaultEventsPriority(3)), "priority");
    ofx.guiSetHeaderColor(new of.Color(80));
    ofx.guiSetBackgroundColor(new of.Color(0));
    ofx.guiSetBorderColor(new of.Color(120, 100));
    ofx.guiSetTextColor(new of.Color(255));
    ofx.guiSetFillColor(new of.Color(128));
}

let panel, value, done = false;
function setup() {
    of.setVerticalSync(false);
    panels();
    adding();
    layout();
    files();
    settings();
    value = new Parameter("value", 0.5);
    panel = new Panel(new ParameterGroup("drawn", value), JSON_FILE, 0, 0);
    panel.getControl(0).setFillColor(new of.Color(0, 255, 0)).setBackgroundColor(new of.Color(255, 0, 0));
}

// A quarter and three quarters along the slider, near its lower edge.
function sample() {
    of.background(0);
    of.setColor(10, 20, 30);
    panel.draw();
    of.drawRectangle(210, 0, 10, 10);
    const screen = new of.Image().grabScreen(0, 0, 220, 60), y = Math.floor(panel.getControl(0).getShape().y + 16);
    check(screen.getColor(215, 5).r === 10, "drawing keeps the color");
    return [50, 150].map(x => screen.getColor(x, y)).map(c => c.r > 200 ? "red" : c.g > 200 ? "green" : "other").join();
}

function draw() {
    if (done) return;
    done = true;
    check(sample() === "green,red", "half slider");
    value.set(0.9);
    check(sample() === "green,green", "changed value");
    value.set(0.1);
    check(sample() === "red,red", "small value");
    panel.minimize();
    check(sample() === "other,other", "minimized");
    panel.maximize();
    // OpenGL 2.1 does not allow this.
    if (!throws(() => ofx.guiSetFont("missing.ttf", 10), "before creating panels")) {
        check(ofx.guiSetFont("missing.ttf", 10) === false && sample() === "red,red", "missing font");
        if (of.File.doesFileExist("/System/Library/Fonts/Monaco.ttf")) {
            check(ofx.guiSetFont("/System/Library/Fonts/Monaco.ttf", 10) && sample() === "red,red", "font");
            ofx.guiSetBitmapFont();
        }
        check(of.bufferToFile("ofxChoc-gui-test.ttf", "no font") && !ofx.guiSetFont("ofxChoc-gui-test.ttf", 10) && of.File.removeFile("ofxChoc-gui-test.ttf"), "broken font");
    }
    check(throws(() => ofx.guiSetFont("a.ttf")) && throws(() => ofx.guiSetFont("a.ttf", 0)), "invalid font");
    const all = new Panel(createAll("all"), JSON_FILE, 0, 0);
    for (const enabled of [true, false]) {
        ofx[enabled ? "guiEnableHiResDisplay" : "guiDisableHiResDisplay"]();
        all.draw();
    }
    console.log("GUI PASS");
    of.exit(0);
}
