// Run with ofJsRuntime -f ofJsRuntime/tests/image.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const same = (c, r, g, b, a = 255) => c.r === r && c.g === g && c.b === b && c.a === a;
const near = (c, r, g, b, d = 6) => Math.abs(c.r - r) <= d && Math.abs(c.g - g) <= d && Math.abs(c.b - b) <= d;
const I = of.Image;
const pixels = (w, h, data, format) => new of.Pixels().setFromPixels(data, w, h, format);
const row = image => Array.from(image.getPixels().getData()).join();
// Two rows of red, green and blue, then white, gray and black.
const sample = () => new I(pixels(3, 2, [255,0,0, 0,255,0, 0,0,255, 255,255,255, 128,128,128, 0,0,0], "rgb"));

function setup() {
    const image = new I();
    check(!image.isAllocated() && image.getWidth() === 0 && image.getImageType() === of.IMAGE_UNDEFINED && image.isUsingTexture(), "empty");
    // None of these may touch missing pixels.
    image.update().resize(4, 4).rotate90(1).mirror(true, true).setImageType(of.IMAGE_COLOR).clear().draw(0, 0);
    check(!image.isAllocated() && !image.clone().isAllocated() && image.saveToBytes() === null, "empty edits");

    check(image.allocate(3, 2) === image && image.getImageType() === of.IMAGE_COLOR_ALPHA && row(image) === Array(24).fill(0).join(), "zeroed RGBA");
    image.setColor(1, 1, 10, 20, 30).setColor(2, 1, 1, 2, 3, 4).setColor(0, 0, of.Color.red).setColor(4, {r: 7, g: 8, b: 9});
    check(same(image.getColor(1, 1), 10, 20, 30) && same(image.getColor(2, 1), 1, 2, 3, 4) && same(image.getColor(0), 255, 0, 0), "colors");
    check(same(image.getColor(4), 7, 8, 9) && image.getColor(1.7, 1.2).r === 10 && image.getColor(0, 0) instanceof of.Color, "color arguments");
    image.allocate(3, 2);
    check(image.getColor(1, 1).r === 10 && same(image.setColor(of.Color.blue).getColor(2, 0), 0, 0, 255), "same allocation keeps pixels");
    check(image.allocate(5, 1, of.IMAGE_GRAYSCALE).getPixels().getNumChannels() === 1 && image.getWidth() === 5, "gray allocation");

    // Pixels are copied in both directions and converted to an image format.
    const source = pixels(1, 1, [3, 2, 1, 9], "bgra");
    check(same(new I(source).getColor(0, 0), 1, 2, 3, 9) && source.getPixelFormat() === "bgra", "BGRA pixels");
    check(same(new I(pixels(1, 1, [50, 60], "gray_alpha")).getColor(0, 0), 50, 50, 50, 60), "gray with alpha");
    const original = sample();
    const copy = original.clone();
    copy.setColor(of.Color.white);
    original.getPixels().set(0);
    check(same(original.getColor(0, 0), 255, 0, 0) && copy.getColor(2, 1).r === 255, "copies");

    const gray = sample().setImageType(of.IMAGE_GRAYSCALE);
    check(gray.getImageType() === of.IMAGE_GRAYSCALE, "gray type");
    const [r, g, b, white] = gray.getPixels().getData();
    check(g > r && r > b && Math.abs(r - 54) <= 1 && Math.abs(b - 18) <= 1 && white === 255, "gray weights " + [r, g, b]);
    check(same(gray.setImageType(of.IMAGE_COLOR_ALPHA).getColor(0, 0), r, r, r), "gray to RGBA");
    const alpha = sample().setImageType(of.IMAGE_COLOR_ALPHA);
    check(row(alpha).startsWith("255,0,0,255,0,255,0,255") && row(alpha.setImageType(of.IMAGE_COLOR)) === row(sample()), "RGB and RGBA");

    const turned = sample().rotate90(1);
    check(turned.getWidth() === 2 && turned.getHeight() === 3 && same(turned.getColor(1, 2), 0, 0, 255) && row(turned.rotate90(-1)) === row(sample()), "rotate");
    check(same(sample().mirror(false, true).getColor(0, 0), 0, 0, 255) && same(sample().mirror(true, false).getColor(0, 1), 255, 0, 0), "mirror");
    const cropped = sample().crop(1, 0, 2, 2);
    check(cropped.getWidth() === 2 && same(cropped.getColor(1, 0), 0, 0, 255), "crop");
    check(same(new I().cropFrom(sample(), 2, 0, 1, 1).getColor(0, 0), 0, 0, 255), "crop from another image");
    const own = sample();
    check(own.cropFrom(own, 1, 0, 1, 1).getWidth() === 1 && same(own.getColor(0, 0), 0, 255, 0), "crop from itself");
    for (const type of [0, 1, 2]) for (const [w, h] of [[1, 1], [2, 7], [33, 5]]) {
        const flat = new I().allocate(5, 3, type).setColor(new of.Color(200, 200, 200)).resize(w, h);
        check(flat.getWidth() === w && flat.getHeight() === h && flat.getImageType() === type && near(flat.getColor(w - 1, h - 1), 200, 200, 200, 1), "resize " + type);
    }
    check(near(sample().resize(30, 20).getColor(1, 1), 255, 0, 0, 40), "resized channel order");

    // Files and encoded bytes.
    const name = "ofxChoc-image-test";
    for (const [extension, d] of [["png", 0], ["bmp", 0], ["tif", 0], ["jpg", 12]]) {
        const big = new I().allocate(16, 16, of.IMAGE_COLOR).setColor(new of.Color(200, 100, 50));
        const path = `${name}.${extension}`;
        check(big.save(path) === true, "save " + path);
        const loaded = new I(path);
        check(loaded.getWidth() === 16 && near(loaded.getColor(8, 8), 200, 100, 50, d), "load " + path);
    }
    const translucent = new I(pixels(2, 1, [255, 0, 0, 40, 0, 0, 255, 255], "rgba"));
    const png = translucent.saveToBytes();
    check(png instanceof Uint8Array && String.fromCharCode(...png.slice(1, 4)) === "PNG", "PNG bytes");
    const decoded = new I();
    check(decoded.load(png) && row(decoded) === row(translucent), "bytes round trip");
    const shifted = new Uint8Array(png.length + 9);
    shifted.set(png, 5);
    check(decoded.load(shifted.subarray(5, 5 + png.length)) && decoded.load(png.buffer) && row(decoded) === row(translucent), "byte views");
    check(decoded.loadFromBase64("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==") &&
          same(decoded.getColor(0, 0), 255, 0, 0), "base64");
    const photo = new I().allocate(64, 64, of.IMAGE_COLOR);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) photo.setColor(x, y, x * 4, y * 4, (x * y) % 256);
    const best = photo.saveToBytes(of.IMAGE_FORMAT_JPEG), worst = photo.saveToBytes(of.IMAGE_FORMAT_JPEG, of.IMAGE_QUALITY_WORST);
    check(worst.length < best.length && translucent.saveToBytes(of.IMAGE_FORMAT_JPEG)[0] === 0xff, "JPEG quality");
    check(decoded.load(best, {grayscale: true, accurate: true, exifRotate: true}) && decoded.getImageType() === of.IMAGE_GRAYSCALE, "load settings");
    let encoded = 0;
    for (let format = 0; format <= 34; format++) for (const type of [0, 1, 2]) {
        const bytes = new I().allocate(8, 8, type).saveToBytes(format);
        if (bytes) encoded++;
    }
    check(encoded >= 9, "formats " + encoded);
    // Failed loads leave an empty image.
    check(!decoded.load("missing.png") && !decoded.isAllocated() && !decoded.load(new Uint8Array(0)) && !decoded.load(new Uint8Array(50)), "failed loads");
    check(!decoded.load(png.slice(0, 20)) && !decoded.loadFromBase64("@@@") && !new I().save(name + "-empty.png"), "truncated");

    const plain = new of.Pixels();
    check(of.loadImage(plain, name + ".png") && same(plain.getColor(3, 3), 200, 100, 50) && !of.loadImage(plain, "missing.png"), "load pixels");
    check(of.saveImage(pixels(1, 1, [90, 40], "gray_alpha"), name + ".png") && same(new I(name + ".png").getColor(0, 0), 90, 90, 90, 40), "save pixels");

    let rejected = 0;
    const q = sample();
    const bad = [() => q.allocate(0, 5), () => q.allocate(5, 5, 3), () => q.allocate(1e6, 1e6), () => q.allocate(NaN, 2), () => q.resize(0, 1),
                 () => q.resize(-2, 5), () => q.crop(2, 0, 2, 1), () => q.crop(-1, 0, 1, 1), () => q.crop(0, 0, 0, 1), () => q.cropFrom({}, 0, 0, 1, 1),
                 () => q.cropFrom(q, 0, 0, 4, 1), () => q.getColor(3, 0), () => q.getColor(0, -1), () => q.getColor(), () => q.setColor(0, 2, of.Color.red),
                 () => q.setColor("red"), () => q.setImageType(3), () => q.setFromPixels({}), () => q.setFromPixels(q), () => q.bind(-1), () => q.bind(32),
                 () => q.draw(1), () => q.draw("a", 0), () => q.drawSubsection(0, 0, 1, 1), () => q.load(), () => q.load(5), () => q.load("a", {grayscale: 1}),
                 () => q.load(png, 3), () => q.load(new Float32Array(4)), () => q.loadFromBase64(), () => q.save(), () => q.save("a.png", 9), () => q.saveToBytes(35),
                 () => q.saveToBytes(0, 7), () => q.grabScreen(0, 0, 0, 5), () => q.rotate90("a"), () => q.mirror(1, 0), () => new I(3), () => new I({}),
                 () => of.loadImage(q, "a.png"), () => of.saveImage(plain, 3)];
    bad.forEach((f, i) => { try { f(); } catch (e) { if (e instanceof TypeError) rejected++; else console.log("not a TypeError: " + i + " " + e.message); } });
    check(rejected === bad.length && row(q) === row(sample()), "invalid arguments " + rejected + " of " + bad.length);
    for (const f of [() => q.getColor(16), () => q.getColor(-1), () => q.setColor(16, of.Color.red), () => new I().getColor(0)])
        check(message(f).includes("outside"), "color index");
    check(message(() => new I(new of.Pixels())).includes("not allocated"), "empty pixels");
    q.destroy();
    check(message(() => q.draw(0, 0)) === "Image was destroyed", "destroyed");
}

let frames = 0;
const fbo = new of.Fbo();
function drawn(draw) {
    fbo.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    draw();
    fbo.end();
    return fbo.readToPixels();
}
function draw() {
    const image = sample();
    if (!frames) {
        fbo.allocate(120, 90);
        let p = drawn(() => image.draw(10, 10, 30, 20));
        check(p.getColor(0, 0).r === 0 && p.getColor(12, 12).r > 200 && p.getColor(38, 12).b > 200, "draw");
        for (const f of [() => image.draw({x: 10, y: 10}, 30, 20), () => image.draw(10, 10, 0, 30, 20), () => image.draw({x: 10, y: 10, width: 30, height: 20})])
            check(drawn(f).getColor(38, 12).b > 200, "draw overloads");
        p = drawn(() => image.drawSubsection(0, 0, 40, 40, 1, 0, 1, 1));
        check(near(p.getColor(20, 5), 0, 255, 0, 40) && p.getColor(50, 5).g === 0, "subsection");
        p = drawn(() => image.setAnchorPercent(0.5, 0.5).draw(60, 45, 30, 20));
        check(p.getColor(46, 36).r > 200 && p.getColor(80, 60).r === 0, "anchor");
        p = drawn(() => image.resetAnchor().setAnchorPoint(5, 0).draw(15, 0, 30, 20));
        check(p.getColor(11, 1).r > 200, "anchor point");
        image.resetAnchor();
        // Edits reach the texture after update().
        image.setColor(new of.Color(0, 0, 200));
        check(drawn(() => image.draw(0, 0, 30, 20)).getColor(2, 2).r > 200, "texture before update");
        check(drawn(() => image.update().draw(0, 0, 30, 20)).getColor(2, 2).b === 200, "texture after update");
        for (const type of [0, 1, 2])
            check(drawn(() => new I().allocate(7, 5, type).draw(0, 0, 50, 50)).getColor(20, 20).r === 0, "new texture " + type);
        check(drawn(() => new I().setUseTexture(false).setFromPixels(sample().getPixels()).draw(0, 0, 50, 50)).getColor(5, 5).r === 0, "no texture");
        image.bind().unbind().bind(3).unbind(3);

        // The window capture uses BGRA. Every edit must keep its colors.
        of.background(0);
        of.setColor(200, 100, 50);
        of.drawRectangle(0, 0, 40, 40);
        const w = 21, h = 13;
        const shot = new I().grabScreen(0, 0, w, h);
        const edits = [s => s, s => s.clone(), s => s.rotate90(1), s => s.mirror(true, true), s => s.crop(1, 1, 5, 5), s => s.resize(9, 9),
                       s => s.setImageType(of.IMAGE_COLOR), s => new I().cropFrom(s, 3, 3, 4, 4), s => new I(s.getPixels()),
                       s => { const c = new I(); c.load(s.saveToBytes()); return c; }];
        edits.forEach((edit, i) => {
            const result = edit(shot.clone());
            check(near(result.getColor(result.getWidth() - 1, result.getHeight() - 1), 200, 100, 50, 8) && near(result.getColor(Math.floor(result.getWidth() / 2), 1), 200, 100, 50, 8), "screen edit " + i);
            check(near(drawn(() => result.draw(0, 0, 50, 50)).getColor(25, 25), 200, 100, 50, 8), "drawn screen edit " + i);
        });
        const level = shot.clone().setImageType(of.IMAGE_GRAYSCALE).getColor(2, 2).r;
        check(Math.abs(level - (200 * 0.2126 + 100 * 0.7152 + 50 * 0.0722)) <= 8, "screen gray " + level);
        check(shot.grabScreen().getWidth() === of.getWidth() && shot.getHeight() === of.getHeight(), "whole window");
    }
    of.background(40);
    of.setColor(255);
    image.draw(20, 20, 300, 200);
    // Temporary images and their textures are released every frame.
    for (let i = 0; i < 5; i++) new I().allocate(1500, 1500).draw(0, 0, 10, 10);
    if (++frames < 60) return;
    console.log("IMAGE PASS");
    of.exit();
}
