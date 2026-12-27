// Run with ofJsRuntime -f ofJsRuntime/tests/pixels.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const row = p => Array.from(p.getData()).join();
const gray = (w, h, data) => new of.Pixels().setFromPixels(data, w, h, 1);
const same = (c, r, g, b, a) => c.r === r && c.g === g && c.b === b && c.a === a;
function setup() {
    const P = of.Pixels;
    const p = new P();
    check(!p.isAllocated() && p.size() === 0 && p.getPixelFormat() === null && p.getData().length === 0, "empty");
    check(p.allocate(3, 2, 4) === p && p.getData() instanceof Uint8ClampedArray && p.getData().every(v => v === 0), "zeroed allocation");
    check(p.getWidth() === 3 && p.getHeight() === 2 && p.getNumChannels() === 4 && p.size() === 24 && p.getTotalBytes() === 24 &&
          p.getBytesPerPixel() === 4 && p.getBitsPerPixel() === 32 && p.getBytesStride() === 12 && p.getBytesPerChannel() === 1, "layout");
    p.setColor(new of.Color(1, 2, 3, 4)).setColor(1, 1, {r:300, g:-5, b:6}).setColor(4, of.Color.red);
    check(same(p.getColor(0, 0), 1, 2, 3, 4) && same(p.getColor(1, 1), 255, 0, 6, 255) && same(p.getColor(4), 255, 0, 0, 255), "colors");
    check(p.getColor(1, 1) instanceof of.Color && p.getPixelIndex(1, 1) === 16, "pixel index");
    check(p.set(7).set(3, 300).getData().slice(0, 4).join() === "7,7,7,255", "set");

    // Data is copied, whichever typed array view holds it.
    const data = p.getData();
    data[0] = 99;
    check(p.getColor(0).r === 7 && p.setData(data).getColor(0).r === 99, "data copies");
    const view = new Uint8Array(new Uint8Array(30).map((_, i) => i).buffer, 6, 24);
    check(p.setData(view).getColor(0).r === 6 && p.setData(Array(24).fill(1.6)).getColor(0).r === 2, "views and arrays");

    const bgr = new P().allocate(1, 1, of.PIXELS_BGR).setColor(0, 0, {r:1, g:2, b:3});
    check(bgr.getPixelFormat() === "bgr" && row(bgr) === "3,2,1", "BGR");
    check(row(bgr.clone().setNumChannels(4)) === "1,2,3,255", "BGR to RGBA");
    check(row(bgr.clone().rotate90(1).swapRgb()) === "1,2,3", "swap channels");
    const alpha = new P().setFromPixels([9, 8], 1, 1, of.PIXELS_GRAY_ALPHA);
    check(row(alpha.clone().setNumChannels(4)) === "9,9,9,8" && row(alpha.clone().setNumChannels(1)) === "9", "gray with alpha");
    check(row(gray(1, 1, [5]).setNumChannels(3)) === "5,5,5", "gray to RGB");

    const grid = gray(3, 2, [1, 2, 3, 4, 5, 6]);
    const turned = [0, 1, 2, 3, -1].map(n => row(grid.clone().rotate90(n)));
    check(turned.join("|") === "1,2,3,4,5,6|4,1,5,2,6,3|6,5,4,3,2,1|3,6,2,5,1,4|3,6,2,5,1,4", "rotation");
    check(grid.clone().rotate90(1).getWidth() === 2 && row(alpha.clone().rotate90(1)) === "9,8", "rotated size");
    check(row(grid.clone().mirror(true, false)) === "4,5,6,1,2,3", "mirror");
    const target = new P();
    grid.mirrorTo(target, false, true);
    check(row(target) === "3,2,1,6,5,4", "mirror odd width");
    grid.rotate90To(target, 1);
    check(row(target) === turned[1] && row(grid) === turned[0], "rotate to");
    grid.cropTo(target, 1, 0, 2, 2);
    check(row(target) === "2,3,5,6" && row(grid.clone().crop(2, 1, 1, 1)) === "6", "crop");
    const own = grid.clone();
    own.cropTo(own, 0, 1, 3, 1);
    check(row(own) === "4,5,6", "crop to itself");

    // Enlarging more than twice reads out of bounds in the native function.
    const wide = gray(2, 1, [0, 100]);
    check(wide.clone().resize(8, 1) === true && !new P().resize(2, 2), "resize result");
    const resized = method => { const q = wide.clone(); q.resize(8, 3, method); return Array.from(q.getData()).slice(16); };
    check(resized().join() === "0,0,0,0,100,100,100,100", "nearest");
    check(resized(of.INTERPOLATE_BILINEAR).join() === "0,0,13,38,63,88,100,100", "bilinear");
    const cubic = resized(of.INTERPOLATE_BICUBIC);
    check(cubic[0] === 0 && cubic[2] < 13 && cubic[5] > 88 && cubic[7] >= 100 && Math.abs(cubic[3] + cubic[4] - 100) <= 1, "bicubic");
    const flat = new P().allocate(5, 4, 3).set(200);
    for (const method of [1, 2, 3]) for (const size of [1, 2, 7, 50]) {
        const q = flat.clone();
        q.resize(size, size, method);
        check(q.getData().every(v => v === 200) && q.size() === size * size * 3, "constant resize");
    }
    const half = new P().allocate(1, 1, 1);
    check(grid.resizeTo(half) && !grid.resizeTo(new P().allocate(1, 1, 3)) && !grid.resizeTo(new P()), "resize to");

    const canvas = new P().allocate(3, 2, 1);
    check(wide.pasteInto(canvas, 1, 1) && row(canvas) === "0,0,0,0,0,100", "paste");
    check(!wide.pasteInto(canvas, 2, 0) && wide.blendInto(canvas, 1, 1) && canvas.getColor(5).r === 200, "blend");
    const channels = p.clone().set(0).setChannel(2, new P().allocate(3, 2, 1).set(50));
    check(row(channels.getChannel(2)) === "50,50,50,50,50,50" && channels.getColor(0).r === 0, "channels");
    const other = grid.clone();
    other.swap(wide);
    check(other.size() === 2 && wide.size() === 6, "swap");
    check(P.pixelBitsFromPixelFormat("rgb") === 24 && P.bytesFromPixelFormat(4, 2, of.PIXELS_RGBA) === 32, "format sizes");

    let rejected = 0;
    const bad = [() => p.allocate(0, 1, 1), () => p.allocate(1, 1, 5), () => p.allocate(1, 1, "nv12"), () => p.allocate(1e6, 1e6, 4),
                 () => p.allocate(1, 1), () => p.setData([1]), () => p.setData("abc"), () => p.setData(new Float32Array(24)),
                 () => p.setFromPixels([1, 2], 1, 1, 1), () => p.getColor(3, 0), () => p.getColor(0, 2), () => p.getColor(22),
                 () => p.getColor(-1), () => p.setColor(3, 0, {r:1, g:1, b:1}), () => p.set(4, 1), () => p.getChannel(4),
                 () => p.setChannel(0, grid.clone().crop(0, 0, 1, 1)), () => p.crop(2, 0, 2, 1), () => p.crop(3, 0, 1, 1),
                 () => p.setNumChannels(2), () => p.resize(2, 2, 4), () => p.resize(0, 2), () => p.pasteInto({}, 0, 0),
                 () => new P(1), () => new of.Image().setFromPixels({}), () => new of.Fbo().readToPixels({})];
    for (const f of bad) try { f(); } catch (e) { if (e instanceof TypeError) rejected++; }
    check(rejected === bad.length && p.size() === 24, "invalid arguments " + rejected);
    check(message(() => new of.Image().setFromPixels(new P())).includes("not allocated"), "empty image source");
    check(message(() => new of.Fbo().readToPixels()).includes("not allocated"), "empty fbo");
    check(!new of.Image().getPixels().isAllocated() && !new of.VideoPlayer().getPixels().isAllocated(), "empty sources");

    p.destroy();
    for (const f of [() => p.getData(), () => p.setData([]), () => p.getWidth()])
        check(message(f) === "Pixels was destroyed", "destroyed");
}

let frames = 0;
const fbo = new of.Fbo();
const image = new of.Image();
function draw() {
    if (!frames) {
        fbo.allocate(101, 60);
        for (const [format, r] of [["rgb", 200], ["bgr", 200], ["rgba", 200], ["bgra", 200], ["gray", 200], ["gray_alpha", 200]]) {
            const source = new of.Pixels().allocate(3, 5, format).setColor({r, g: 20, b: 10});
            image.setFromPixels(source);
            check(image.getWidth() === 3 && image.getColor(2, 4).r === r && image.getPixels().getColor(2, 4).r === r, "image " + format);
            // Read back what the graphics card drew.
            fbo.begin();
            of.clear(0, 0, 0, 255);
            of.setColor(255);
            image.draw(50, 10, 30, 30);
            fbo.end();
            const drawn = fbo.readToPixels();
            const c = drawn.getColor(65, 25);
            check(drawn.getWidth() === 101 && c.r === r && c.b === (format.startsWith("gray") ? r : 10), "drawn " + format);
            check(drawn.getColor(5, 5).r === 0, "background");
        }
        check(!image.getPixels().clone().destroy(), "image pixels");
    }
    // Temporary pixels are released every frame.
    for (let i = 0; i < 10; i++) {
        const noise = new of.Pixels().allocate(1000, 1000, 4);
        const data = noise.getData();
        data[i] = 255;
        noise.setData(data);
        if (!i) image.setFromPixels(noise);
    }
    image.draw(0, 0);
    if (++frames < 60) return;
    console.log("PIXELS PASS");
    of.exit();
}
