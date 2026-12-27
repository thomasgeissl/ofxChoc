// Run with ofJsRuntime -f ofJsRuntime/tests/fbo.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const near = (c, r, g, b, a = 255, d = 3) => [c.r - r, c.g - g, c.b - b, c.a - a].every(v => Math.abs(v) <= d);
const F = of.Fbo;
const paint = (fbo, draw, mode) => {
    fbo.begin(mode);
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    draw();
    return fbo.end();
};
const at = (fbo, x, y, attachment) => fbo.readToPixels(undefined, attachment).getColor(x, y);
const corner = () => { of.setColor(255, 0, 0); of.drawRectangle(0, 0, 10, 10); };

function allocation() {
    const fbo = new F();
    check(!fbo.isAllocated() && fbo.getWidth() === 0 && fbo.getNumTextures() === 0 && fbo.draw(0, 0) === fbo, "empty");
    for (const f of [() => fbo.begin(), () => fbo.readToPixels(), () => fbo.setAnchorPercent(0.5, 0.5), () => fbo.resetAnchor(), () => fbo.activateAllDrawBuffers(), () => fbo.clearDepthBuffer(1)])
        check(message(f).includes("not allocated"), "empty " + f);
    check(message(() => fbo.end()).includes("begin()"), "end without begin");
    check(fbo.allocate(21.9, 13.2) === fbo && fbo.isAllocated() && fbo.getWidth() === 21 && fbo.getHeight() === 13, "allocate");
    for (const samples of [0, 4]) for (const name of ["RGBA8", "RGBA16", "RGBA16F", "RGBA32F", "R8", "RG8", "R32F", "RG32F", "RGB8"]) {
        // A reused FBO must take the new format and start empty.
        fbo.allocate(21, 13, of["GL_" + name], samples);
        check(fbo.getTexture().getTextureData().glInternalFormat === of["GL_" + name], "format " + name);
        check(fbo.readToPixels().getData().every(v => v === 0), `zeroed ${name} ${samples}`);
        paint(fbo, corner);
        check(at(fbo, 3, 3).r === 255 && at(fbo, 15, 3).r === 0 && at(fbo, 3, 11).r === 0, `drawn ${name} ${samples}`);
    }
    check(F.maxSamples() >= 4 && F.maxDrawBuffers() >= 4 && F.maxColorAttachments() >= 4 && F.checkGLSupport(), "limits");
    const target = fbo.allocate(30, 20).getTexture();
    check(target.getTextureData().textureTarget === of.GL_TEXTURE_RECTANGLE, "rectangle");
    fbo.allocate({width: 8, height: 4, textureTarget: of.GL_TEXTURE_2D, wrapModeHorizontal: of.GL_REPEAT, wrapModeVertical: of.GL_MIRRORED_REPEAT, minFilter: of.GL_NEAREST, maxFilter: undefined});
    const data = target.getTextureData();
    check(data.width === 8 && data.textureTarget === of.GL_TEXTURE_2D && data.wrapModeHorizontal === of.GL_REPEAT && data.wrapModeVertical === of.GL_MIRRORED_REPEAT &&
          data.minFilter === of.GL_NEAREST && data.magFilter === of.GL_LINEAR && data.glInternalFormat === of.GL_RGBA, "settings");
    fbo.clear();
    check(!fbo.isAllocated() && !target.isAllocated(), "clear");

    let rejected = 0;
    const size = {width: 4, height: 4};
    const bad = [() => fbo.allocate(), () => fbo.allocate(0, 4), () => fbo.allocate(4, NaN), () => fbo.allocate(4, 4, 1), () => fbo.allocate(4, 4, of.GL_RGBA, -1), () => fbo.allocate({width: 4}),
                 () => fbo.allocate({...size, depth: true}), () => fbo.allocate({...size, useDepth: 1}), () => fbo.allocate({...size, colorFormats: [3]}), () => fbo.allocate({...size, minFilter: of.GL_REPEAT}),
                 () => fbo.allocate({...size, toString: 1}), () => fbo.begin(4), () => fbo.draw(1), () => fbo.draw("a", 2), () => fbo.readToPixels({}), () => fbo.readToPixels(new of.Pixels(), -1),
                 () => fbo.getTexture("a"), () => fbo.setActiveDrawBuffers([0.5]), () => fbo.setActiveDrawBuffer(-1), () => fbo.setDefaultTextureIndex(-1), () => new F(3)];
    bad.forEach((f, i) => { try { f(); } catch (e) { if (e instanceof TypeError) rejected++; else console.log("not a TypeError: " + i + " " + e.message); } });
    check(rejected === bad.length, `invalid arguments ${rejected} of ${bad.length}`);
    check(message(() => fbo.allocate({...size, numColorbuffers: 100})).includes("up to") && message(() => fbo.allocate({...size, numColorbuffers: 0})).includes("needs a color") &&
          message(() => fbo.allocate(of.getMaxTextureSize() + 1, 4)).includes("size") && message(() => fbo.allocate({...size, wrapModeVertical: of.GL_REPEAT})).includes("GL_TEXTURE_2D"), "limits");
    fbo.destroy();
    const kept = new F().allocate(6, 6).getTexture();
    check(message(() => fbo.draw(0, 0)) === "Fbo was destroyed" && kept.getWidth() === 6 && kept.readToPixels().size() === 144, "destroyed");
}

function drawing() {
    const canvas = new F().allocate(100, 80), fbo = paint(new F().allocate(20, 10), () => { of.setColor(255, 0, 0); of.drawRectangle(0, 0, 10, 5); of.setColor(0, 0, 255); of.drawRectangle(10, 5, 10, 5); });
    check(near(at(fbo, 2, 2), 255, 0, 0) && near(at(fbo, 12, 2), 0, 0, 0) && near(at(fbo, 12, 7), 0, 0, 255), "orientation");
    for (const f of [() => fbo.draw(10, 10, 40, 20), () => fbo.draw({x: 10, y: 10}, 40, 20), () => fbo.draw({x: 10, y: 10, width: 40, height: 20}), () => fbo.drawSubsection(10, 10, 40, 20, 0, 0, 20, 10),
                     () => fbo.setAnchorPercent(0.5, 0.5).draw(30, 20, 40, 20).resetAnchor(), () => fbo.setAnchorPoint(5, 0).draw(15, 10, 40, 20).resetAnchor()]) {
        paint(canvas, f);
        check(near(at(canvas, 14, 14), 255, 0, 0) && near(at(canvas, 45, 26), 0, 0, 255) && near(at(canvas, 5, 5), 0, 0, 0), "draw " + f);
    }
    paint(canvas, () => fbo.draw(10, 10));
    check(near(at(canvas, 12, 12), 255, 0, 0) && near(at(canvas, 25, 17), 0, 0, 255) && near(at(canvas, 35, 12), 0, 0, 0), "natural size");

    // Without a matrix flip the content is upside down.
    paint(fbo, corner, of.FBOMODE_PERSPECTIVE);
    fbo.allocate(20, 40);
    paint(fbo, corner, of.FBOMODE_PERSPECTIVE);
    check(near(at(fbo, 2, 37), 255, 0, 0) && near(at(fbo, 2, 2), 0, 0, 0), "no flip");

    // Drawing in an outer FBO continues after an inner one ends.
    const inner = new F().allocate(12, 7), deep = new F().allocate(5, 5, of.GL_RGBA, 4);
    for (const samples of [0, 4]) {
        canvas.allocate(100, 80, of.GL_RGBA, samples);
        of.setColor(0, 255, 0);
        canvas.begin();
        of.clear(0, 0, 0, 255);
        of.pushMatrix();
        of.translate(20, 0);
        of.setColor(255, 0, 0);
        inner.begin();
        of.clear(0, 0, 0, 255);
        deep.begin();
        of.clear(1, 2, 3, 255);
        deep.end();
        of.setColor(0, 0, 255);
        of.drawRectangle(0, 0, 4, 4);
        inner.end();
        check(of.getViewportWidth() === 100 && of.getViewportHeight() === 80, "outer viewport");
        of.drawRectangle(0, 0, 10, 10);
        of.popMatrix();
        inner.getTexture().draw(50, 50);
        of.drawRectangle(0, 70, 10, 10);
        canvas.end();
        check(near(at(inner, 1, 1), 0, 0, 255) && near(at(inner, 1, 5), 0, 0, 0) && near(at(deep, 2, 2), 1, 2, 3), "inner FBO");
        check(near(at(canvas, 25, 5), 255, 0, 0) && near(at(canvas, 5, 5), 0, 0, 0) && near(at(canvas, 5, 75), 255, 0, 0) && near(at(canvas, 25, 75), 0, 0, 0), "outer FBO " + samples);
    }
    check(of.getViewportWidth() === of.getWidth(), "window viewport");

    canvas.begin();
    check(message(() => canvas.begin()).includes("already") && message(() => canvas.allocate(5, 5)).includes("end()") && message(() => canvas.clear()).includes("end()") &&
          message(() => canvas.readToPixels()).includes("multisampled") && message(() => canvas.getTexture().getWidth()).includes("multisampled"), "active FBO");
    inner.begin();
    check(message(() => canvas.end()).includes("inner"), "wrong order");
    inner.end();
    canvas.end();

    // Antialiased edges.
    paint(canvas, () => of.drawTriangle(0, 0, 100, 0, 0, 80));
    let gray = 0;
    for (const v of canvas.readToPixels().getData()) if (v > 20 && v < 235) gray++;
    check(gray > 50, "multisampling " + gray);
}

function buffers() {
    // Depth and stencil.
    const scene = () => { of.enableDepthTest(); of.setColor(255, 0, 0); of.drawRectangle(0, 0, 10, 20, 20); of.setColor(0, 0, 255); of.drawRectangle(0, 0, 0, 20, 20); of.disableDepthTest(); };
    const fbo = new F();
    for (const settings of [{useDepth: true}, {useDepth: true, useStencil: true}, {useStencil: true}, {useDepth: true, numSamples: 4}, {useDepth: true, depthStencilAsTexture: true},
                            {useDepth: true, useStencil: true, depthStencilAsTexture: true}, {useDepth: true, depthStencilAsTexture: true, depthStencilInternalFormat: of.GL_DEPTH_COMPONENT32F}]) {
        fbo.allocate({width: 40, height: 30, ...settings});
        paint(fbo, scene);
        check(near(at(fbo, 5, 5), 255, 0, 0), "depth " + JSON.stringify(settings));
        const depth = fbo.getDepthTexture();
        check(depth.isAllocated() === !!settings.depthStencilAsTexture, "depth texture");
        if (depth.isAllocated()) {
            const values = depth.readToFloats();
            check(values.length === 1200 && values[1199] === 1 && values[45] > 0 && values[45] < 1, "depth values " + values[45]);
            check(message(() => depth.loadData(new of.Pixels().allocate(40, 30, 1))).includes("Depth"), "depth is read only");
        }
    }
    check(near(at(paint(fbo.allocate({width: 40, height: 30}), scene), 5, 5), 0, 0, 255), "no depth");
    // The rest needs OpenGL 3.
    if (!MODERN) return;
    const shadow = new F().allocate({width: 9, height: 9, numColorbuffers: 0, useDepth: true, depthStencilAsTexture: true});
    check(shadow.getNumTextures() === 0 && shadow.getDepthTexture().getWidth() === 9 && message(() => shadow.draw(0, 0)).includes("no texture"), "only depth");
    // Several color textures with their own formats.
    const shader = new of.Shader();
    check(shader.load(__dirname + "/fbo.vert", __dirname + "/fbo.frag"), "shader");
    const fill = fbo => { fbo.begin(); shader.begin(); of.drawRectangle(0, 0, 9, 9); shader.end(); fbo.end(); };
    for (const numSamples of [0, 4]) {
        fbo.allocate({width: 9, height: 9, colorFormats: [of.GL_RGBA8, of.GL_RGBA32F], numSamples});
        check(fbo.getNumTextures() === 2 && at(fbo, 1, 1, 1).a === 0, "attachments");
        fill(fbo);
        check(near(at(fbo, 4, 4), 255, 0, 0) && at(fbo, 4, 4, 1).g === 0, "only the first is active");
        fbo.activateAllDrawBuffers();
        fill(fbo);
        check(Math.abs(fbo.getTexture(1).readToFloats()[1] - 300) < 0.1, "float attachment " + numSamples);
        fbo.clearColorBuffer(new of.Color(0, 0, 255)).clearColorBuffer(1, new of.Color(255, 255, 0)).clearDepthBuffer(1).clearStencilBuffer(0).clearDepthStencilBuffer(1, 0);
        check(near(at(fbo, 4, 4), 0, 0, 255) && near(at(fbo, 4, 4, 1), 255, 255, 0), "clear buffers " + numSamples);
        fbo.setActiveDrawBuffer(1);
        fill(fbo);
        check(near(at(fbo, 4, 4), 0, 0, 255) && near(at(fbo, 4, 4, 1), 0, 255, 0), "second is active");
        fbo.setActiveDrawBuffers([0]);
        fbo.setDefaultTextureIndex(1);
        check(near(fbo.getTexture().readToPixels().getColor(1, 1), 0, 255, 0) && fbo.getDefaultTextureIndex() === 1, "default texture");
        fbo.setDefaultTextureIndex(0);
    }
    for (const f of [() => fbo.setActiveDrawBuffers([0, 2]), () => fbo.readToPixels(undefined, 2), () => fbo.setDefaultTextureIndex(7).draw(0, 0), () => fbo.resetAnchor()])
        check(message(f).includes("no texture"), "attachment index " + f);
}

const MODERN = true;
let frames = 0;
const left = new F().allocate(50, 50);
function draw() {
    of.background(0);
    if (!frames++) {
        allocation();
        drawing();
        buffers();
        // An FBO dropped while drawing stays alive until end() is due.
        new F().allocate(5, 5).begin();
        left.begin();
        of.translate(30, 30);
        throw Error("expected: this leaves two FBOs open");
    }
    // The runtime closed them, so drawing reaches the window again.
    of.setColor(200, 100, 50);
    of.drawRectangle(0, 0, 21, 13);
    const shot = new of.Image().grabScreen(0, 0, 40, 30);
    check(near(shot.getColor(5, 5), 200, 100, 50, 255, 8) && near(shot.getColor(5, 25), 0, 0, 0), "window after an exception");
    left.begin();
    left.end();
    // Temporary FBOs and their textures are released every frame.
    for (let i = 0; i < 5; i++) new F().allocate(1500, 1500).getTexture().draw(0, 0, 10, 10);
    if (frames < 60) return;
    console.log("FBO PASS");
    of.exit();
}
