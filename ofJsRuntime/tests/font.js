// Run with ofJsRuntime -f ofJsRuntime/tests/font.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const close = (a, b, d = 0.01) => Math.abs(a - b) <= d;
const F = of.Font;
const canvas = new of.Fbo();
// The bounds and the amount of what f draws in white.
const drawn = f => {
    canvas.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    f();
    canvas.end();
    return ink(canvas.readToPixels(), 0);
};
const ink = (pixels, channel) => {
    const data = pixels.getData(), w = pixels.getWidth(), n = pixels.getNumChannels();
    const r = { left: Infinity, top: Infinity, right: -1, bottom: -1, sum: 0 };
    for (let i = channel; i < data.length; i += n) {
        if (data[i] < 100) continue;
        const p = (i - channel) / n, x = p % w, y = Math.floor(p / w);
        r.left = Math.min(r.left, x); r.right = Math.max(r.right, x);
        r.top = Math.min(r.top, y); r.bottom = Math.max(r.bottom, y);
        r.sum += data[i] / 255;
    }
    return r;
};
const same = (a, b, d, amount = 0.05) => ["left", "top", "right", "bottom"].every(k => close(a[k], b[k], d)) && close(a.sum, b.sum, b.sum * amount);
const make = (rest = {}) => {
    const font = new F();
    check(font.load({ fontName: of.TTF_SANS, fontSize: 30, ...rest }), "load " + JSON.stringify(rest));
    return font;
};

function loading() {
    const font = new F();
    check(!font.isLoaded() && font.isUsingTexture() && font.getNumCharacters() === 0 && !font.getFontTexture().isAllocated(), "empty");
    for (const f of [() => font.stringWidth("a"), () => font.getStringMesh("a", 0, 0), () => font.getStringAsPoints("a"), () => font.getCharacterAsPoints("a"), () => font.getStringTexture("a"),
                     () => font.isValidGlyph("a"), () => font.getLineHeight(), () => font.setLineHeight(3), () => font.getFontAtlasPixels()])
        check(message(f) === "Font is not loaded", "empty " + f);
    // As in C++, drawing only logs an error, so that a missing font does not stop a sketch.
    check(drawn(() => font.drawString("a", 20, 50).drawStringAsShapes("a", 20, 50)).sum === 0, "draw empty");

    for (const name of [of.TTF_SANS, of.TTF_SERIF, of.TTF_MONO]) check(font.load(name) && font.getSize() === 12 && font.isAntiAliased() && font.getNumCharacters() === 224, name);
    check(font.isValidGlyph("ä") && font.isValidGlyph(228) && !font.isValidGlyph("Ω"), "default characters");
    check(font.load(of.TTF_SANS, 20.7, false, false) && font.getSize() === 20 && !font.isAntiAliased() && !font.isValidGlyph("ä"), "arguments");
    check(new Set(font.getFontAtlasPixels().getData()).size === 2, "not antialiased");
    // Failures leave an unloaded font.
    for (const bad of [() => font.load("no-such-font", 20), () => font.load(__dirname + "/font.js", 20), () => font.load(__dirname, 20), () => font.load({ fontName: of.TTF_SANS, fontSize: 20, index: 9999 }),
                       () => font.load(of.TTF_SANS, 20000)]) {
        check(font.load(of.TTF_SANS, 20) && font.isLoaded(), "before " + bad);
        check(bad() === false && !font.isLoaded() && !font.getFontTexture().isAllocated() && message(() => font.stringWidth("a")).includes("not loaded"), "failure " + bad);
    }
    if (of.getTargetPlatform() === of.TARGET_OSX) {
        // Fonts without usable outlines crash the native function.
        check(!font.load("Apple Color Emoji", 20) && !font.load({ fontName: "Apple Color Emoji", fontSize: 20, ranges: of.Alphabet.Emoji }), "emoji");
    }
    const wide = make({ ranges: [of.Unicode.UppercaseLatin, { begin: 0x3b1, end: 0x3b3 }], dpi: 72 });
    check(wide.isValidGlyph("γ") && wide.isValidGlyph(" ") && !wide.isValidGlyph("a") && wide.getNumCharacters() === 30 && wide.stringWidth("A A") > wide.stringWidth("AA"), "ranges");
    check(make({ ranges: of.Alphabet.Greek }).stringWidth("Ω") > 5 && of.Alphabet.Emoji.length === 7 && of.Unicode.Latin.begin === 32 && of.Unicode.Latin.end === 127, "alphabets");
    check(close(make({ dpi: 144 }).stringWidth("Hello") / make({ dpi: 72 }).stringWidth("Hello"), 2, 0.1), "dpi");
    F.setGlobalDpi(72);
    check(close(make().getLineHeight(), make({ dpi: 72 }).getLineHeight()), "global dpi");
    F.setGlobalDpi(96);

    let rejected = 0;
    const settings = { fontName: of.TTF_SANS, fontSize: 20 };
    const bad = [() => new F("a"), () => font.load(), () => font.load(3), () => font.load("a", 0), () => font.load("a", -4), () => font.load("a", NaN), () => font.load("a", 12, 1), () => font.load("a\ud800", 12),
                 () => font.load("a", 12, true, true, true, -1), () => font.load({ fontName: "a" }), () => font.load({ ...settings, size: 3 }), () => font.load({ ...settings, index: -1 }), () => font.load({ ...settings, direction: 2 }),
                 () => font.load({ ...settings, ranges: [{ begin: 5, end: 2 }] }), () => font.load({ ...settings, ranges: [of.Alphabet.Greek] }), () => font.drawString("a"), () => font.drawString("a", NaN, 0), () => font.stringWidth(),
                 () => font.isValidGlyph("ab"), () => font.isValidGlyph(""), () => font.isValidGlyph(-1), () => font.setLetterSpacing("1"), () => F.setGlobalDpi(0), () => font.setDirection(3)];
    bad.forEach((f, i) => { try { f(); } catch (e) { if (e instanceof TypeError) rejected++; else console.log("not a TypeError: " + i + " " + e.message); } });
    check(rejected === bad.length, `invalid arguments ${rejected} of ${bad.length}`);
    font.destroy();
    check(message(() => font.isLoaded()) === "Font was destroyed", "destroyed");
}

function measuring() {
    const font = make();
    const plain = font.stringWidth("Hello you");
    const box = font.getStringBoundingBox("Hello", 100, 50);
    check(box instanceof of.Rect && close(box.width, font.stringWidth("Hello")) && close(box.height, font.stringHeight("Hello")) && box.y < 50, "bounding box");
    const shown = drawn(() => font.drawString("Hello", 100, 50));
    check(close(shown.left, box.x, 6) && close(shown.right, box.x + box.width, 6) && close(shown.top, box.y, 2) && close(shown.bottom, box.y + box.height, 2), "box fits " + JSON.stringify([box, shown]));
    check(close(font.getStringWidth("Hello you"), plain) && close(font.getStringHeight("Hello"), box.height) && font.stringWidth(42) === font.stringWidth("42"), "earlier names");
    check(font.setLetterSpacing(1.5).stringWidth("Hello you") > plain && font.getLetterSpacing() === 1.5, "letter spacing");
    font.setLetterSpacing(1);
    check(close(font.setSpaceSize(3).stringWidth("Hello you") - plain, 2 * font.getCharAdvance(" "), 0.1) && font.getSpaceSize() === 3, "space size");
    font.setSpaceSize(1);
    const step = font.stringHeight("H\nH") - font.stringHeight("H");
    check(close(step, font.getLineHeight(), 0.1) && close(font.setLineHeight(80).stringHeight("H\nH") - font.stringHeight("H"), 80, 0.1), "line height");
    check(font.getAscenderHeight() > 0 && font.getDescenderHeight() < 0 && font.getGlyphBBox().height > 30 && font.getCharWidth("W") > font.getCharWidth(105), "metrics");
    check(font.stringWidth("") === 0 && font.stringWidth("a\ud800b") > 0, "unusual text");
}

function drawing() {
    const font = make({ contours: true });
    const text = "Wäfjy &8";
    const texture = drawn(() => font.drawString(text, 40, 60));
    const shapes = drawn(() => font.drawStringAsShapes(text, 40, 60));
    check(texture.sum > 300 && same(shapes, texture, 3, 0.2), "shapes " + JSON.stringify([texture, shapes]));
    // Characters without a glyph are left out, also as shapes.
    check(same(drawn(() => font.drawStringAsShapes("a\tb Ωc", 40, 60)), drawn(() => font.drawString("a\tb Ωc", 40, 60)), 3, 0.2), "tabs");
    check(drawn(() => { of.noFill(); font.drawStringAsShapes("W", 40, 60); of.fill(); }).sum < drawn(() => font.drawStringAsShapes("W", 40, 60)).sum * 0.8, "outlines");
    const upright = drawn(() => font.drawString("Aj", 40, 60));

    const mesh = font.getStringMesh("Aj", 40, 60);
    check(mesh.getNumVertices() === 8 && mesh.getNumIndices() === 12, "mesh");
    const atlas = font.getFontTexture();
    check(same(drawn(() => { atlas.bind(); mesh.draw(); atlas.unbind(); }), upright, 1), "drawn mesh");
    check(atlas.getWidth() === font.getFontAtlasPixels().getWidth() && font.getFontAtlasPixels().getNumChannels() === 2, "atlas");
    check(font.setUseTexture(false) === font && !atlas.isAllocated() && !font.isUsingTexture() && font.setUseTexture(true) && atlas.isAllocated() && same(drawn(() => font.drawString("Aj", 40, 60)), upright, 0), "texture off and on");

    const letter = font.getCharacterAsPoints("A");
    check(letter instanceof of.Path && same(drawn(() => letter.draw(40, 60)), drawn(() => font.drawStringAsShapes("A", 40, 60)), 1), "character path");
    const paths = font.getStringAsPoints("A Z");
    check(paths.length === 3 && same(drawn(() => paths.forEach(p => p.draw(40, 60))), drawn(() => font.drawStringAsShapes("A Z", 40, 60)), 1), "string paths");
    const size = path => path.getOutline().reduce((n, line) => n + line.size(), 0);
    const simple = make({ contours: true, simplifyAmt: 2 });
    const points = f => size(f.getStringAsPoints("S", true, false)[0]);
    check(points(simple) > 5 && points(simple) < points(font) / 5 && points(simple) === size(simple.getCharacterAsPoints("S", true, false)), "simplified");
    const flat = make();
    for (const f of [() => flat.drawStringAsShapes("a", 0, 0), () => flat.getStringAsPoints("a"), () => flat.getCharacterAsPoints("a")]) check(message(f).includes("contours"), "contours " + f);

    // Text as a texture, placed so that the baselines match. A leading j reaches over the left edge.
    for (const s of ["Hello", "ÄÖ f", "two\nlines", "tab\tb"]) {
        const image = font.getStringTexture(s);
        const y = 60 - Math.trunc(font.getLineHeight() + font.getDescenderHeight());
        check(image instanceof of.Texture && same(drawn(() => image.draw(40, y)), drawn(() => font.drawString(s, 40, 60)), 1, 0.06), "string texture " + s);
        check(close(image.getWidth(), font.stringWidth(s), 6), "texture width " + s);
    }
    for (const s of ["j", "f", "jWf", "Å\ng"]) check(close(ink(font.getStringTexture(s).readToPixels(), 1).sum, drawn(() => font.drawString(s, 60, 60)).sum, drawn(() => font.drawString(s, 60, 60)).sum * 0.06), "complete " + s);
    check(font.getStringTexture("").getHeight() >= 30, "empty texture");

    font.setDirection(of.TTF_RIGHT_TO_LEFT);
    const reversed = drawn(() => font.drawString("ab cd", 200, 60));
    check(reversed.right <= 201 && reversed.left < 170 && close(ink(font.getStringTexture("ab cd").readToPixels(), 1).sum, reversed.sum, reversed.sum * 0.06), "right to left");

    // Views and shapes outlive their font. Loading again updates the view.
    const other = make();
    const view = other.getFontTexture(), before = view.getWidth();
    other.load(of.TTF_SANS, 90);
    check(view.getWidth() > before, "view follows");
    other.destroy();
    check(view.isAllocated() && view.readToPixels().getWidth() === view.getWidth(), "view keeps font");
}

let frames = 0;
const shown = new F();
function draw() {
    if (!frames) {
        canvas.allocate(300, 160);
        loading();
        measuring();
        drawing();
        shown.load({ fontName: of.TTF_SERIF, fontSize: 40, contours: true });
    }
    of.background(40);
    of.setColor(255, 200, 80);
    shown.drawString("Größe fjord", 30, 80).drawStringAsShapes("Größe fjord", 30, 160);
    of.noFill();
    shown.drawStringAsShapes("Größe fjord", 30, 240);
    of.fill();
    // Temporary fonts and textures are released every frame.
    make().getStringTexture("temporary\ntexture").draw(30, 280);
    if (++frames < 60) return;
    console.log("FONT PASS");
    of.exit();
}
