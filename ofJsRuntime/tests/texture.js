// Run with ofJsRuntime -f ofJsRuntime/tests/texture.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const near = (c, r, g, b, d = 3) => Math.abs(c.r - r) <= d && Math.abs(c.g - g) <= d && Math.abs(c.b - b) <= d;
const same = (a, b) => Array.from(a).join() === Array.from(b).join();
const T = of.Texture;
const pixels = (w, h, data, format) => new of.Pixels().setFromPixels(data, w, h, format);
const data = texture => texture.readToPixels().getData();
// Red, green and blue above white, gray and black.
const colors = [255,0,0, 0,255,0, 0,0,255, 255,255,255, 128,128,128, 0,0,0];
const sample = () => new T().loadData(pixels(3, 2, colors, "rgb")).setTextureMinMagFilter(of.GL_NEAREST, of.GL_NEAREST);
const flat = (w, h, r, g, b, a = 255) => new of.Pixels().allocate(w, h, 4).setColor(new of.Color(r, g, b, a));

const canvas = new of.Fbo();
function drawn(draw) {
    canvas.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    draw();
    canvas.end();
    return canvas.readToPixels();
}

function memory() {
    const texture = new T();
    check(!texture.isAllocated() && texture.getWidth() === 0 && texture.getTextureData().textureID === 0, "empty");
    texture.draw(0, 0).clear().bind().unbind();
    check(message(() => texture.readToPixels()).includes("not allocated") && message(() => texture.generateMipmap()).includes("not allocated"), "empty reads");
    check(texture.allocate(5, 3) === texture && texture.isAllocated() && texture.getTextureData().glInternalFormat === of.GL_RGBA8 && texture.getHeight() === 3, "allocate");
    check(texture.getTextureData().textureTarget === of.GL_TEXTURE_RECTANGLE && texture.getTextureData().tex_t === 5, "rectangle");
    for (const [name, channels] of [["R8", 1], ["R16", 1], ["R16F", 1], ["R32F", 1], ["RG8", 2], ["RG16", 2], ["RG16F", 2], ["RG32F", 2], ["RGB8", 3],
                                    ["RGB16", 3], ["RGB16F", 3], ["RGB32F", 3], ["RGBA8", 4], ["RGBA16", 4], ["RGBA16F", 4], ["RGBA32F", 4]])
        for (const rectangle of [true, false]) {
            const bytes = data(texture.allocate(33, 70, of["GL_" + name], rectangle));
            check(bytes.length === 33 * 70 * channels && bytes.every(v => v === 0), "zeroed " + name);
        }
    check(texture.getTextureData().textureTarget === of.GL_TEXTURE_2D && texture.getTextureData().tex_t === 1, "2D target");

    // Odd widths need the right row alignment in both directions.
    for (const [format, channels] of [["gray", 1], ["gray_alpha", 2], ["rgb", 3], ["rgba", 4]]) for (const w of [1, 3, 5, 8]) {
        const source = Array.from({length: w * 3 * channels}, (_, i) => (i * 37) % 256);
        for (const load of [t => t.loadData(pixels(w, 3, source, format)), t => t.allocate(pixels(w, 3, source, format)), t => t.allocate(pixels(w, 3, source, format), false),
                            t => t.loadData(new Uint8Array(source), w, 3)])
            check(same(data(load(new T())), source), `round trip ${format} ${w}`);
    }
    check(same(data(new T().loadData(pixels(1, 1, [3, 2, 1, 9], "bgra"))), [1, 2, 3, 9]) && same(data(new T().loadData(pixels(1, 1, [3, 2, 1], "bgr"))), [1, 2, 3]), "BGR pixels");
    check(same(data(new T().loadData(new Uint8Array([3, 2, 1, 9]), 1, 1, of.GL_BGRA)), [1, 2, 3, 9]), "BGRA bytes");
    check(same(data(texture.loadData(pixels(3, 2, colors, "rgb"))).slice(0, 4), [255, 0, 0, 255]) && texture.getWidth() === 3, "another size keeps the format");

    const floats = new Float32Array([-1.5, 1e6, 0.25, 7, 1, 2, 3, 4]);
    for (const [w, h] of [[8, 1], [4, 1], [1, 2]]) check(same(new T().loadData(floats, w, h).readToFloats(), floats), "floats " + w);
    check(same(new T().loadData(floats.subarray(1, 4), 1, 1).readToFloats(), [1e6, 0.25, 7]), "float view");
    check(new T().loadData(new Uint16Array([0, 32768, 65535]), 3, 1).readToFloats()[2] === 1, "16-bit integers");
    check(new T().loadData(floats, 2, 1).getTextureData().glInternalFormat === of.GL_RGBA32F, "float format");

    let rejected = 0;
    const big = of.getMaxTextureSize() + 1;
    const bad = [() => texture.allocate(0, 4), () => texture.allocate(4, 1.5), () => texture.allocate(4, 4, 1), () => texture.allocate(4), () => texture.allocate({}),
                 () => texture.loadData(floats, 3, 1), () => texture.loadData(floats, 0, 1), () => texture.loadData(floats, 2, 1, of.GL_RGB), () => texture.loadData(new Float64Array(4), 1, 1),
                 () => texture.loadData([1, 2, 3, 4], 1, 1), () => texture.loadData(), () => texture.readToPixels({}), () => texture.bind(32), () => texture.unbind(-1), () => texture.draw("a", 1),
                 () => texture.setTextureWrap(1, 2), () => texture.setTextureMinMagFilter(of.GL_LINEAR, of.GL_LINEAR_MIPMAP_LINEAR), () => texture.setAlphaMask({}), () => texture.setTextureMatrix([1]),
                 () => texture.setSwizzle(of.GL_RED, of.GL_RED), () => texture.loadScreenData(0, 0, 0, 1), () => new T(4), () => canvas.getTexture(-2), () => canvas.getTexture(0.5)];
    bad.forEach((f, i) => { try { f(); } catch (e) { if (e instanceof TypeError) rejected++; else console.log("not a TypeError: " + i + " " + e.message); } });
    check(rejected === bad.length, `invalid arguments ${rejected} of ${bad.length}`);
    check(message(() => texture.allocate(big, 1)).includes("size") && message(() => texture.loadData(new of.Pixels())).includes("not allocated"), "sizes");
    check(texture.getWidth() === 3 && message(() => new T().allocate(new of.Pixels())).includes("not allocated"), "failed calls change nothing");
    texture.destroy();
    check(message(() => texture.draw(0, 0)) === "Texture was destroyed", "destroyed");
}

function drawing() {
    const texture = sample();
    for (const f of [() => texture.draw(10, 10, 30, 20), () => texture.draw({x: 10, y: 10}, 30, 20), () => texture.draw(10, 10, 0, 30, 20), () => texture.draw({x: 10, y: 10, width: 30, height: 20}),
                     () => texture.draw({x: 10, y: 10}, {x: 40, y: 10}, {x: 40, y: 30}, {x: 10, y: 30}), () => texture.drawSubsection({x: 10, y: 10, width: 30, height: 20}, {x: 0, y: 0, width: 3, height: 2}),
                     () => { texture.bind(); texture.getQuad({x: 10, y: 10}, {x: 40, y: 10}, {x: 40, y: 30}, {x: 10, y: 30}).draw(); texture.unbind(); }]) {
        const p = drawn(f);
        check(near(p.getColor(12, 12), 255, 0, 0) && near(p.getColor(38, 12), 0, 0, 255) && near(p.getColor(12, 28), 255, 255, 255) && near(p.getColor(8, 12), 0, 0, 0), "draw " + f);
    }
    check(near(drawn(() => texture.drawSubsection(0, 0, 40, 40, 1, 0, 1, 1)).getColor(20, 5), 0, 255, 0), "subsection");
    check(near(drawn(() => texture.setAnchorPercent(0.5, 0.5).draw(60, 45, 30, 20)).getColor(46, 36), 255, 0, 0), "anchor");
    texture.resetAnchor();
    check(same(Object.values(texture.getCoordFromPoint(1, 1)), [1, 1]) && texture.getCoordFromPercent(0.5, 1).x === 1.5, "rectangle coordinates");
    const mesh = texture.getMeshForSubsection(0, 0, 0, 30, 20, 0, 0, 3, 2, true, of.RECTMODE_CORNER);
    check(mesh instanceof of.Mesh && mesh.getNumVertices() === 4 && mesh.getTexCoord(2).x === 3, "subsection mesh");

    // Gray textures show gray with the default renderer, also after growing.
    const gray = new T().loadData(pixels(1, 1, [100], "gray"));
    check(near(drawn(() => gray.draw(0, 0, 9, 9)).getColor(4, 4), 100, 100, 100), "gray");
    check(near(drawn(() => gray.loadData(pixels(2, 2, [100, 100, 100, 100], "gray")).draw(0, 0, 9, 9)).getColor(4, 4), 100, 100, 100), "grown gray");
    const red = new T().loadData(new Uint8Array([100]), 1, 1);
    check(near(drawn(() => red.draw(0, 0, 9, 9)).getColor(4, 4), 100, 0, 0), "without swizzle");
    check(near(drawn(() => red.setRGToRGBASwizzles(true).draw(0, 0, 9, 9)).getColor(4, 4), 100, 100, 100), "gray swizzle");
    check(near(drawn(() => red.setRGToRGBASwizzles(false).setSwizzle(of.GL_TEXTURE_SWIZZLE_B, of.GL_RED).draw(0, 0, 9, 9)).getColor(4, 4), 100, 0, 100), "swizzle");

    // Repetition and mipmaps need GL_TEXTURE_2D.
    check(message(() => texture.setTextureWrap(of.GL_REPEAT, of.GL_REPEAT)).includes("disableArbTex") && message(() => texture.generateMipmap()).includes("disableArbTex"), "rectangle limits");
    texture.setTextureWrap(of.GL_CLAMP_TO_EDGE, of.GL_CLAMP_TO_EDGE);
    of.disableArbTex();
    check(!of.getUsingArbTex(), "ARB setting");
    const square = sample();
    check(square.getTextureData().textureTarget === of.GL_TEXTURE_2D && square.getCoordFromPercent(1, 1).x === 1, "2D texture");
    square.setTextureWrap(of.GL_REPEAT, of.GL_REPEAT);
    let p = drawn(() => square.drawSubsection(0, 0, 60, 20, 0, 0, 6, 2));
    check(near(p.getColor(5, 5), 255, 0, 0) && near(p.getColor(35, 5), 255, 0, 0) && near(p.getColor(55, 5), 0, 0, 255), "repeat");
    check(message(() => square.setTextureMinMagFilter(of.GL_LINEAR_MIPMAP_LINEAR, of.GL_LINEAR)).includes("generateMipmap"), "missing mipmap");
    check(!square.hasMipmap() && square.generateMipmap().hasMipmap(), "mipmap");
    const checker = new Uint8Array(64 * 64).map((_, i) => ((i + (i >> 6)) & 1) * 255);
    const smooth = new T().enableMipmap().loadData(checker, 64, 64);
    check(smooth.hasMipmap() && Math.abs(drawn(() => smooth.draw(0, 0, 4, 4)).getColor(1, 1).r - 128) < 6, "mipmapped draw");
    // Allocated again, the smaller levels must exist too.
    check(near(drawn(() => smooth.allocate(32, 32).draw(0, 0, 4, 4)).getColor(1, 1), 0, 0, 0), "allocated mipmaps");
    of.enableNormalizedTexCoords();
    check(of.getUsingNormalizedTexCoords(), "normalized");
    of.disableNormalizedTexCoords();
    of.disableTextureEdgeHack();
    check(!of.isTextureEdgeHackEnabled(), "edge hack");
    of.enableTextureEdgeHack();

    const shift = [1,0,0,0, 0,1,0,0, 0,0,1,0, 1/3,0,0,1];
    check(!square.isUsingTextureMatrix() && square.setTextureMatrix(shift).isUsingTextureMatrix() && Math.abs(square.getTextureMatrix()[12] - 1/3) < 1e-6, "texture matrix");
    check(near(drawn(() => square.draw(0, 0, 30, 20)).getColor(5, 5), 0, 255, 0) && !square.disableTextureMatrix().isUsingTextureMatrix(), "drawn matrix");
    of.enableArbTex();

    const mask = new T().loadData(new Uint8Array([255,255,255,255, 0,0,0,0]), 2, 1).setTextureMinMagFilter(of.GL_NEAREST, of.GL_NEAREST);
    const masked = new T().loadData(flat(2, 1, 200, 100, 50));
    of.enableAlphaBlending();
    p = drawn(() => masked.setAlphaMask(mask).draw(0, 0, 20, 10));
    check(near(p.getColor(4, 5), 200, 100, 50) && near(p.getColor(15, 5), 0, 0, 0), "mask");
    // The mask stays valid without its wrapper.
    masked.setAlphaMask(new T().loadData(flat(2, 1, 255, 255, 255)));
    check(near(drawn(() => masked.draw(0, 0, 20, 10)).getColor(15, 5), 200, 100, 50), "dropped mask");
    check(near(drawn(() => masked.disableAlphaMask().draw(0, 0, 20, 10)).getColor(15, 5), 200, 100, 50), "no mask");
    check(message(() => masked.setAlphaMask(square)).includes("target") && message(() => masked.setAlphaMask(new T())).includes("not allocated"), "invalid masks");
}

function owners() {
    // Views follow their owner and keep an image alive.
    const image = new of.Image();
    const view = image.getTexture();
    check(!view.isAllocated() && view.getWidth() === 0, "empty image");
    image.setFromPixels(flat(2, 2, 10, 20, 30));
    check(view.isAllocated() && near(view.readToPixels().getColor(1, 1), 10, 20, 30, 0), "image view");
    image.allocate(7, 5);
    check(view.getWidth() === 7 && near(new of.Image(flat(4, 4, 9, 8, 7)).getTexture().readToPixels().getColor(3, 3), 9, 8, 7, 0), "reallocated and dropped image");
    view.loadData(flat(7, 5, 1, 2, 3));
    check(message(() => view.loadData(flat(8, 5, 1, 2, 3))).includes("7 x 5"), "view size");
    for (const f of [() => view.allocate(3, 3), () => view.allocate(flat(1, 1, 0, 0, 0)), () => view.clear(), () => view.loadScreenData(0, 0, 1, 1)])
        check(message(f).includes("belongs to Image"), "owned " + f);
    image.destroy();
    check(view.getWidth() === 7, "destroyed image");

    const fbo = new of.Fbo();
    const target = fbo.getTexture();
    check(!target.isAllocated() && message(() => target.getWidth()).includes("no texture yet"), "empty FBO");
    for (const samples of [0, 4]) {
        fbo.allocate(9, 6, of.GL_RGBA32F, samples).begin();
        of.clear(255, 128, 0, 255);
        fbo.end();
        check(target.getWidth() === 9 && near(target.readToPixels().getColor(4, 4), 255, 128, 0), "FBO view " + samples);
        check(near(drawn(() => target.draw(0, 0, 40, 40)).getColor(20, 20), 255, 128, 0) && target.readToFloats().length === 9 * 6 * 4, "drawn FBO " + samples);
    }
    check(message(() => fbo.getTexture(5).getWidth()).includes("no texture yet"), "attachment");
    fbo.destroy();
    check(message(() => target.draw(0, 0)) === "Fbo was destroyed" && message(() => fbo.getTexture()).includes("destroyed"), "destroyed FBO");

    for (const [name, video] of [["VideoPlayer", new of.VideoPlayer()], ["VideoGrabber", new of.VideoGrabber()]]) {
        const texture = video.getTexture();
        check(!texture.isAllocated() && !video.getTexture().isAllocated(), "closed " + name);
        video.destroy();
        check(message(() => texture.isAllocated()) === name + " was destroyed", "destroyed " + name);
    }
}

function shaders() {
    const shader = new of.Shader();
    const texture = new T().loadData(new Float32Array([0.25, 200, 0.5]), 3, 1);
    check(message(() => shader.setUniformTexture("a", 3, 0)).startsWith("Invalid") && message(() => shader.setUniformTexture("a", texture, 32)).startsWith("Invalid") &&
          message(() => shader.setUniformTexture("a", new T(), 1)).includes("not allocated"), "uniform arguments");
    check(shader.load(__dirname + "/texture.vert", __dirname + "/texture.frag"), "test shader");
    const image = new of.Image(flat(1, 1, 0, 100, 0));
    const p = drawn(() => {
        shader.begin();
        shader.setUniformTexture("values", texture, 1).setUniformTexture("other", image, 2);
        of.drawRectangle(0, 0, 40, 40);
        shader.end();
    });
    // red = values[0], green = other.g, blue = values[1] / 400
    check(near(p.getColor(20, 20), 64, 100, 128), "uniform textures " + JSON.stringify(p.getColor(20, 20)));
    check(near(drawn(() => of.drawRectangle(0, 0, 40, 40)).getColor(20, 20), 255, 255, 255), "state after shader");
}

let frames = 0;
function draw() {
    if (!frames) {
        canvas.allocate(120, 90);
        memory();
        drawing();
        owners();
        shaders();
        of.background(0);
        of.setColor(200, 100, 50);
        of.drawRectangle(0, 0, 21, 13);
        const screen = new T().allocate(40, 30);
        screen.loadScreenData(0, 0, 21, 13);
        const p = screen.readToPixels();
        check(screen.getWidth() === 21 && p.getWidth() === 21 && p.getHeight() === 13 && near(p.getColor(20, 12), 200, 100, 50, 8), "screen");
        check(near(drawn(() => { of.setColor(255); screen.draw(0, 0); }).getColor(10, 6), 200, 100, 50, 8), "drawn screen");
        check(message(() => screen.loadScreenData(0, 0, 41, 1)).includes("larger"), "large screen area");
        // Reading textures must not break window captures with an odd width.
        sample().readToPixels();
        check(near(new of.Image().grabScreen(0, 0, 21, 13).getColor(5, 5), 200, 100, 50, 8), "capture after reading");
    }
    of.background(40);
    of.setColor(255);
    sample().draw(20, 20, 300, 200);
    // Temporary textures are released every frame.
    for (let i = 0; i < 5; i++) new T().allocate(1500, 1500).draw(0, 0, 10, 10);
    if (++frames < 60) return;
    console.log("TEXTURE PASS");
    of.exit();
}
