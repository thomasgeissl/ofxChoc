// Run with ofJsRuntime -f ofJsRuntime/tests/shadow.js
// Uses a panorama from the examples of openFrameworks.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const close = (a, b, d = 3) => Math.abs(a - b) <= d;
const show = c => [c.r, c.g, c.b].join();
const black = new of.Color(0), white = new of.Color(255);
const PANORAMA = "../../../../../examples/gl/materialPBRExample/bin/data/modern_buildings_2_1k.hdr";
const cam = new of.Camera().setPosition(0, 0, 100);
let fbo;

function render(draw, x = 32, y = 32) {
    fbo.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    cam.begin(new of.Rect(0, 0, 64, 64));
    draw();
    cam.end();
    fbo.end();
    return fbo.readToPixels().getColor(x, y);
}
const phong = new of.Material().setup({ diffuse: white, ambient: black });
const pbr = new of.Material().setup({ diffuse: white, roughness: 1, reflectance: 0 });

// A plane that faces the camera, and a box between its middle and the light.
function scene(material, box = true) {
    material.begin();
    of.drawPlane(0, 0, 0, 200, 200);
    if (box) of.drawBox(30, 0, 30, 14);
    material.end();
}
function light() {
    const l = new of.Light().setPosition(60, 0, 60).lookAt(0, 0, 0).enable();
    l.getShadow().setEnabled(true).setStrength(1).setNearClip(5).setFarClip(400);
    return l;
}

function settings() {
    const l = new of.Light(), s = l.getShadow();
    check(s instanceof of.Shadow && s === l.getShadow() && !s.getIsEnabled() && s.getStrength() === 0.5 && s.getNearClip() === 1 && s.getFarClip() === 1500, "defaults");
    check(s.setNearClip(2).setFarClip(50).setBias(0.25).setNormalBias(-4).setSampleRadius(3).setStrength(0.75) === s, "chain");
    s.setShadowType(of.SHADOW_TYPE_PCF_HIGH).setCullingEnabled(false).setFrontFaceWindingOrder(of.GL_CCW).setDirectionalBounds(100, 200);
    const c = l.clone().getShadow();
    check(c !== s && c.getNearClip() === 2 && c.getFarClip() === 50 && c.getBias() === 0.25 && c.getNormalBias() === -4 && c.getSampleRadius() === 3 && c.getStrength() === 0.75 &&
          c.getShadowTypeAsString() === "PCF High" && !c.isCullingEnabled() && c.getFrontFaceWindingOrder() === of.GL_CCW, "clone");
    c.setStrength(0.5);
    check(s.getStrength() === 0.75, "clones are independent");
    for (const bad of [() => s.setNearClip(0), () => s.setShadowType(4), () => s.setEnabled(1), () => s.setStrength(-1), () => of.Shadow.setDepthMapResolution(0, 0),
                       () => l.renderShadow(), () => l.beginShadowDepthPass(6)])
        check(message(bad).startsWith("Invalid arguments for "), "invalid argument " + bad);
    check(message(() => new of.Shadow()).includes("Shadow of a Light"), "constructor");
    const kept = new of.Light().getShadow(); // keeps its light alive
    for (let i = 0; i < 1000; i++) new of.Vec3();
    check(kept.getStrength() === 0.5, "shadow keeps its light");
    l.destroy();
    check(message(() => s.getBias()).includes("destroyed"), "destroyed light");
}

function shadows() {
    for (const [name, change] of Object.entries({
        point: l => l, spot: l => l.setSpotlight(40, 0),
        directional: l => { l.setDirectional().getShadow().setDirectionalBounds(300, 300); },
        area: l => l.setAreaLight(10, 10)
    })) {
        for (const [kind, material] of Object.entries({ phong, pbr })) {
            const l = light();
            change(l);
            of.disableDepthTest(); // the pass turns it on
            let calls = 0;
            l.renderShadow(() => { calls++; scene(material); });
            of.enableDepthTest();
            const label = `${name} ${kind} `;
            check(calls === l.getNumShadowDepthPasses() && calls === (l.getShadow().isMultiCubeFacePass() ? 6 : 1), label + "passes " + calls);
            const dark = render(() => scene(material)), beside = render(() => scene(material), 32, 8);
            l.getShadow().setStrength(0.5);
            const half = render(() => scene(material));
            l.getShadow().setEnabled(false);
            const lit = render(() => scene(material));
            check(l.renderShadow(() => check(false, "no pass without shadow")) === l, "renderShadow without shadow");
            check(lit.r > 40 && dark.r < 5 && half.r > dark.r + 10 && half.r < lit.r - 5 && beside.r > 30, `${label} dark ${show(dark)} half ${show(half)} lit ${show(lit)} beside ${show(beside)}`);
            l.getShadow().setEnabled(true).setStrength(1);
            l.renderShadow(() => scene(material, false));
            const empty = render(() => scene(material, false));
            check(close(empty.r, lit.r), label + "without box " + show(empty));
            l.destroy();
        }
    }
}

function several() {
    // Enabled in another order than created.
    const first = new of.Light().setDiffuseColor(black).setPosition(0, 0, 500), second = light().setSpotlight(40, 0);
    first.enable();
    second.renderShadow(() => scene(phong));
    check(render(() => scene(phong)).r < 5, "the second light has the shadow");
    first.destroy();
    // Two lights of one type: each has its own depth map from the first frame on.
    const other = new of.Light().setPosition(-60, 0, 60).lookAt(0, 0, 0).setSpotlight(40, 0).enable();
    other.getShadow().setEnabled(true).setStrength(1).setNearClip(5).setFarClip(400);
    for (const l of [second, other]) l.renderShadow(() => scene(phong));
    second.setDiffuseColor(new of.Color(255, 0, 0));
    other.setDiffuseColor(new of.Color(0, 255, 0));
    const c = render(() => scene(phong));
    check(c.r < 5 && c.g > 40, "two spotlights " + show(c));
    second.destroy();
    other.destroy();
    check(of.Shadow.areShadowsSupported() && !of.Shadow.hasActiveShadows(), "no shadow left");

    const l = light().setSpotlight(40, 0);
    of.Shadow.disableAllShadows();
    check(!l.getShadow().getIsEnabled(), "disable all");
    of.Shadow.enableAllShadows().setAllShadowTypes(of.SHADOW_TYPE_HARD).setAllShadowDepthResolutions(256, 128);
    check(l.getShadow().getIsEnabled() && l.getShadow().getShadowTypeAsString() === "Hard" && l.getShadow().getDepthMapWidth() === 256 && l.getShadow().getDepthMapHeight() === 128, "all shadows");
    l.renderShadow(() => scene(phong));
    check(render(() => scene(phong)).r < 5, "other resolution");
    of.Shadow.setAllShadowDepthResolutions(1024, 1024);
    l.destroy();
}

function passes() {
    const l = light().setSpotlight(40, 0);
    // Inside begin() and end() of a camera and an Fbo.
    let c = render(() => { l.renderShadow(() => scene(phong)); scene(phong); });
    check(c.r < 5, "pass inside an Fbo " + show(c));
    c = render(() => { l.renderShadow(() => scene(phong)); scene(phong); }, 32, 8);
    check(c.r > 30, "drawing continues in the Fbo " + show(c));
    c = render(() => { l.getShadow().setEnabled(false).setEnabled(true); l.renderShadow(() => scene(phong)); scene(phong); }, 32, 8);
    check(c.r > 30, "enabling keeps the Fbo " + show(c));

    check(message(() => l.endShadowDepthPass()).includes("needs beginShadowDepthPass()"), "end without begin");
    check(l.beginShadowDepthPass() && message(() => l.beginShadowDepthPass()).includes("before the next"), "two passes");
    check(l.endShadowDepthPass(), "end");
    check(message(() => l.beginShadowDepthPass(1)).includes("fewer"), "pass index");
    check(message(() => l.renderShadow(() => { throw Error("mine"); })) === "mine" && message(() => l.endShadowDepthPass()) !== "", "exception");
    l.beginShadowDepthPass();
    l.getShadow().setEnabled(false);
    l.disable();
    check(l.endShadowDepthPass() && !l.getIsEnabled() && !l.getShadow().getIsEnabled() && !l.beginShadowDepthPass() && !l.endShadowDepthPass(), "disabled in a pass");
    const gone = light().setSpotlight(40, 0);
    gone.beginShadowDepthPass();
    gone.destroy();
    l.setPointLight().enable().getShadow().setEnabled(true);
    if (l.getNumShadowDepthPasses() > 1) check(message(() => l.beginShadowDepthPass()).includes("renderShadow()"), "several passes");
    l.destroy();

    // The native view matrix is invalid for this direction.
    for (const change of [l => l.setSpotlight(40, 0), l => { l.setDirectional().getShadow().setDirectionalBounds(300, 300); }]) {
        const down = new of.Light().setPosition(0, 200, 0).rotateDeg(-90, 1, 0, 0).enable();
        change(down);
        down.getShadow().setEnabled(true).setStrength(1).setNearClip(5).setFarClip(400);
        const floor = box => {
            phong.begin();
            of.pushMatrix();
            of.rotateDeg(-90, 1, 0, 0);
            of.drawPlane(0, 0, 0, 300, 300);
            of.popMatrix();
            if (box) of.drawBox(0, 50, 0, 20);
            phong.end();
        };
        cam.setPosition(0, 100, 100).lookAt(0, 0, 0);
        down.renderShadow(() => floor(false));
        const lit = render(() => floor(false));
        down.renderShadow(() => floor(true));
        const dark = render(() => floor(true));
        check(lit.r > 40 && dark.r < 5, `light from above ${show(lit)} ${show(dark)}`);
        cam.resetTransform().setPosition(0, 0, 100);
        down.destroy();
    }
}

// A material that moves its vertices needs the same in the depth map.
function depthShader() {
    const l = light().setSpotlight(40, 0);
    const main = move => `void main() { sendShadowDepthWorldPosition((modelMatrix * position).xyz + vec3(0.0, ${move}, 0.0)); }`;
    const m = new of.Material().setup({ diffuse: white, roughness: 1 });
    const draw = () => { m.begin(); of.drawBox(30, 0, 30, 14); m.end(); };
    const shade = () => { l.renderShadow(draw); return render(() => scene(pbr, false)).r; };
    check(!m.hasDepthShader() && shade() < 5, "default depth shader");
    m.setDepthShaderMain(main("SHIFT"), "shift").addShaderDefine("SHIFT", "40.0");
    check(m.hasDepthShader() && shade() > 40, "shadow moved away");
    m.addShaderDefine("SHIFT", "0.0");
    check(shade() < 5, "changed definition");
    m.setDepthShaderMain(main("40.0"), "shift");
    check(shade() > 40 && (() => { const c = m.clone(); return c.hasDepthShader(); })(), "changed source");
    m.setup({ diffuse: white });
    check(!m.hasDepthShader() && shade() < 5, "setup removes the depth shader");
    l.destroy();
}

function cubeMaps() {
    const metal = new of.Material().setup({ diffuse: white, metallic: 1, roughness: 0.1 });
    const matte = new of.Material().setup({ diffuse: white, roughness: 1 });
    const look = m => render(() => { m.begin(); of.drawPlane(0, 0, 0, 200, 200); m.end(); });
    const before = look(metal);
    const map = new of.CubeMap();
    check(!map.hasCubeMap() && !map.isHdr() && map.isEnabled() && map.getExposure() === 1, "empty cube map");
    check(show(look(metal)) === show(before), "an empty cube map changes nothing");
    check(!map.load("missing.hdr", 64) && !map.hasCubeMap() && show(look(metal)) === show(before), "missing file");
    for (const bad of [() => map.load("a.hdr"), () => map.load("a.hdr", 0), () => map.load({ resolution: 64 }), () => map.load({ filePath: "a", size: 1 }), () => map.setExposure(2), () => map.drawPrefilteredCube(-1)])
        check(message(bad).startsWith("Invalid arguments for CubeMap."), "invalid argument " + bad);

    // Loading does not depend on the drawing state, and keeps it.
    of.noFill();
    of.enableBlendMode(of.BLENDMODE_ADD);
    let ok = false;
    const c = render(() => { ok = map.load(PANORAMA, 100); of.fill(); of.setColor(10, 20, 30); of.drawPlane(0, 0, 0, 200, 200); });
    of.fill();
    of.enableAlphaBlending();
    check(ok && map.hasCubeMap() && map.hasIrradianceMap() && map.hasPrefilteredMap() && map.isHdr() && map.getFaceResolution() === 128, "load " + PANORAMA);
    check(show(c) === "10,20,30", "loading inside an Fbo " + show(c));
    const lit = look(metal), rough = look(matte);
    check(lit.r + lit.g + lit.b > 60 && show(lit) !== show(before) && rough.r > 20, `light from the cube map ${show(lit)} ${show(rough)}`);
    map.setExposure(0);
    check(look(matte).r < 5, "exposure");
    map.setExposure(1).setEnabled(false);
    check(look(matte).r < 5 && !map.isEnabled(), "disabled");
    map.setEnabled(true);
    check(show(look(matte)) === show(rough), "enabled again");

    // Only one cube map is used, also if the other one has other properties.
    const image = new of.Image();
    image.allocate(64, 32, of.IMAGE_COLOR);
    image.setColor(new of.Color(0, 0, 255));
    image.update();
    image.save("ofxChoc-panorama-test.png");
    const flat = new of.CubeMap();
    check(flat.load("ofxChoc-panorama-test.png", 64) && !flat.isHdr() && !flat.hasIrradianceMap(), "8 bit image");
    check(show(look(matte)) === show(rough), "the first cube map wins");
    map.setEnabled(false);
    const neutral = look(matte);
    check(neutral.r > 40 && close(neutral.r, neutral.b), "neutral light without irradiance " + show(neutral));
    map.setEnabled(true);
    check(show(look(metal)) === show(lit), "irradiance again");

    // The background.
    const blue = render(() => flat.draw());
    check(blue.b > 150 && blue.r < 5, "draw " + show(blue));
    for (const f of [() => map.drawCubeMap(), () => map.drawIrradiance(), () => map.drawPrefilteredCube(0.5)]) {
        const p = render(f);
        check(p.r + p.g + p.b > 30, "draw " + f);
    }
    const front = render(() => { of.setColor(255, 0, 0); of.drawPlane(0, 0, 0, 20, 20); flat.draw(); });
    check(front.r === 255 && front.b === 0, "background stays behind " + show(front));
    check(message(() => { metal.begin(); try { map.draw(); } finally { metal.end(); } }).includes("Material.end()"), "inside a material");
    const l = light().setSpotlight(40, 0);
    l.renderShadow(() => { flat.draw(); scene(phong); });
    flat.destroy();
    map.setEnabled(false);
    check(render(() => scene(phong)).r < 5, "the background casts no shadow");
    check(message(() => l.renderShadow(() => map.load(PANORAMA, 64))).includes("outside"), "load in a pass");
    l.destroy();

    check(map.setEnabled(true).load({ filePath: PANORAMA, resolution: 64, irradianceRes: 16, preFilterRes: 32, flipVertically: false }) && look(matte).r > 10, "settings");
    map.clear();
    check(!map.hasCubeMap() && !map.isHdr() && show(look(metal)) === show(before), "clear");
    map.destroy();
}

function setup() {
    fbo = new of.Fbo();
    fbo.allocate({ width: 64, height: 64, useDepth: true });
    of.enableDepthTest();
    if (of.Material.isPBRSupported()) {
        settings();
        shadows();
        several();
        passes();
        depthShader();
        cubeMaps();
    } else {
        const l = new of.Light().enable();
        check(!l.getShadow().setEnabled(true).getIsEnabled() && !of.Shadow.areShadowsSupported() && !l.beginShadowDepthPass() && l.renderShadow(() => check(false, "no pass")) === l, "unsupported");
        check(!new of.CubeMap().load(PANORAMA, 64), "unsupported cube map");
    }
    globalThis.kept = light().setSpotlight(40, 0);
    kept.beginShadowDepthPass(); // closed when setup returns
}

function draw() {
    if (of.Material.isPBRSupported()) check(message(() => kept.endShadowDepthPass()).includes("needs begin"), "open pass was closed");
    if (of.getFrameNum() < 5) return;
    console.log("SHADOW PASS");
    of.exit();
}
