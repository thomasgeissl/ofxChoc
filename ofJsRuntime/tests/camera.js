// Run with ofJsRuntime -f ofJsRuntime/tests/camera.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const close = (a, b, d = 0.01) => Math.abs(a - b) <= d;
const at = (v, x, y, z, d) => close(v.x, x, d) && close(v.y, y, d) && close(v.z, z, d);
const same = (a, b, d = 0.001) => a.length === 16 && a.every((v, i) => close(v, b[i], d));
const near = (c, r, g, b) => [c.r - r, c.g - g, c.b - b].every(v => Math.abs(v) <= 3);
const N = of.Node, C = of.Camera, E = of.EasyCam;
const S = Math.SQRT1_2;
const VIEW = new of.Rect(0, 0, 200, 100);

function nodes() {
    const n = new N();
    check(at(n.getPosition(), 0, 0, 0) && at(n.getScale(), 1, 1, 1) && n.getParent() === null, "defaults");
    check(n.setPosition(1, 2, 3) === n && n.getX() === 1 && n.getY() === 2 && n.getZ() === 3 && n.getPosition() instanceof of.Vec3, "position");
    check(at(n.move(1, 0, 0).move({ x: 0, y: 1 }).getPosition(), 2, 3, 3), "move");
    n.resetTransform().setOrientation({ x: 0, y: 90, z: 0 });
    check(at(n.getXAxis(), 0, 0, -1) && at(n.getLookAtDir(), -1, 0, 0) && at(n.getUpDir(), 0, 1, 0), "axes");
    const q = n.getOrientationQuat();
    check(close(q.y, S) && close(q.w, S) && close(q.x, 0), "quaternion");
    check(at(new N().setOrientation(q).getXAxis(), 0, 0, -1) && at(new N().setOrientation({ x: 0, y: q.y * 7, z: 0, w: q.w * 7 }).getXAxis(), 0, 0, -1), "set quaternion");
    check(at(n.truck(5).getPosition(), 0, 0, -5) && at(n.boom(2).getPosition(), 0, 2, -5) && at(n.dolly(1).getPosition(), 1, 2, -5), "truck, boom, dolly");
    check(close(new N().tiltDeg(30).getPitchDeg(), 30) && close(new N().panRad(0.5).getHeadingRad(), 0.5) && close(new N().rollDeg(20).getOrientationEulerDeg().z, 20), "angles");
    // The axis does not need to have length 1.
    for (const r of [new N().rotateDeg(90, 0, 0, 5), new N().rotateDeg(90, { x: 0, y: 0, z: 0.1 }), new N().rotateRad(Math.PI / 2, 0, 0, 1), new N().rotate({ x: 0, y: 0, z: S, w: S })])
        check(at(r.getXAxis(), 0, 1, 0), "rotate");
    check(message(() => n.rotateDeg(90, 0, 0, 0)).includes("axis") && message(() => n.setOrientation({ x: 0, y: 0, z: 0, w: 0 })).includes("quaternion"), "no length");
    check(at(new N().setPosition(1, 0, 0).rotateAroundDeg(90, { x: 0, y: 0, z: 1 }, { x: 0, y: 0 }).getPosition(), 0, 1, 0), "rotate around");
    check(at(new N().setScale(2).getScale(), 2, 2, 2) && at(new N().setScale(1, 2, 3).getScale(), 1, 2, 3), "scale");
    const all = new N().setPositionOrientationScale({ x: 1, y: 2, z: 3 }, q, 2);
    check(same(all.getGlobalTransformMatrix(), [0, 0, -2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 1, 2, 3, 1]) && same(all.getLocalTransformMatrix(), all.getGlobalTransformMatrix()), "matrix");
    check(same(new N().setPositionOrientationScale({ x: 1, y: 2, z: 3 }, { x: 0, y: 90 }, { x: 2, y: 2, z: 2 }).getLocalTransformMatrix(), all.getLocalTransformMatrix()), "euler");
}

function looking() {
    const n = new N().setPosition(0, 0, 10);
    for (const f of [() => n.lookAt(10, 0, 10), () => n.lookAt({ x: 10, y: 0, z: 10 }), () => n.lookAt(new N().setPosition(10, 0, 10)), () => n.lookAt(new C().setPosition(10, 0, 10), { x: 0, y: 1, z: 0 })]) {
        n.setOrientation({ x: 0, y: 0, z: 0 });
        check(f() === n && at(n.getLookAtDir(), 1, 0, 0) && at(n.getUpDir(), 0, 1, 0), "lookAt " + f);
    }
    check(at(n.lookAt({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }).getUpDir(), 1, 0, 0), "up vector");
    // These break the native node.
    n.lookAt({ x: 0, y: 50, z: 10 }, { x: 0, y: 1, z: 0 });
    check(at(n.getLookAtDir(), 0, 1, 0), "up vector towards target");
    n.lookAt(n, { x: 0, y: 1, z: 0 }).lookAt(n);
    check(at(n.getLookAtDir(), 0, 1, 0), "look at itself");
    const child = new N().setParent(new N().setPosition(100, 200, 300).rotateDeg(90, 1, 0, 0)).setGlobalPosition(0, 0, 10);
    child.lookAt({ x: 10, y: 0, z: 10 }, { x: 0, y: 1, z: 0 });
    const m = child.getGlobalTransformMatrix();
    check(at({ x: -m[8], y: -m[9], z: -m[10] }, 1, 0, 0) && at({ x: m[4], y: m[5], z: m[6] }, 0, 1, 0), "up vector with parent");
    check(at(new N().orbitDeg(90, 0, 10).getPosition(), 10, 0, 0) && at(new N().orbitRad(0, -Math.PI / 2, 10, new N().setPosition(1, 0, 0)).getPosition(), 1, 10, 0), "orbit");
    child.orbitDeg(90, 0, 10, { x: 1, y: 2, z: 3 });
    const o = child.getGlobalTransformMatrix();
    check(at({ x: o[12], y: o[13], z: o[14] }, 11, 2, 3) && at({ x: o[8], y: o[9], z: o[10] }, 1, 0, 0), "orbit with parent");
}

function parents() {
    const parent = new N().setPosition(10, 0, 0).setScale(2).panDeg(90), child = new C().setPosition(1, 0, 0);
    check(child.setParent(parent) === child && child.getParent() === parent && at(child.getGlobalPosition(), 10, 0, -2) && at(child.getGlobalScale(), 2, 2, 2), "parent");
    child.clearParent();
    check(child.getParent() === null && at(child.getGlobalPosition(), 1, 0, 0), "clear parent");
    // The native function ignores rotation and scale.
    child.setPosition(3, 4, 5).setOrientation({ x: 10, y: 20, z: 30 });
    const before = child.getGlobalTransformMatrix();
    check(same(child.setParent(parent, true).getGlobalTransformMatrix(), before) && !at(child.getPosition(), 3, 4, 5), "maintain transform");
    check(same(child.setParent(new N().setPosition(5, 5, 5).tiltDeg(40), true).getGlobalTransformMatrix(), before), "maintain with new parent");
    check(same(child.clearParent(true).getGlobalTransformMatrix(), before), "clear and maintain");
    check(message(() => child.setParent(new N().setScale(0), true)).includes("scale of 0") && child.getParent() === null, "flat parent");

    // Cycles recurse endlessly in C++.
    const a = new N(), b = new N().setParent(a), c = new E().setParent(b);
    for (const f of [() => a.setParent(a), () => a.setParent(b), () => a.setParent(c, true)]) check(message(f).includes("ancestor"), "cycle " + f);
    check(c.getParent() === b && c.getParent().getParent() === a, "chain");

    // Children keep their parents alive, unless they are destroyed.
    const kept = new N().setParent(new N().setPosition(7, 0, 0));
    for (let i = 0; i < 100; i++) new N().setParent(new C()).setParent(kept);
    check(kept.getGlobalPosition().x === 7 && kept.getParent().getX() === 7, "parent kept");
    const copy = kept.clone(), camera = new C().setFov(33).setParent(kept).clone();
    check(copy !== kept && copy.getParent() === kept.getParent() && camera instanceof C && camera.getFov() === 33 && camera.getParent() === kept, "clone");
    kept.getParent().destroy();
    check(kept.getParent() === null && copy.getParent() === null && kept.getGlobalPosition().x === 0, "destroyed parent");
    check(message(() => { const n = new N(); n.destroy(); kept.setParent(n); }) === "Node was destroyed", "destroyed argument");
}

function cameras() {
    const cam = new C();
    check(cam instanceof N && cam.getFov() === 60 && cam.getNearClip() === 0 && !cam.getOrtho() && !cam.isVFlipped() && !cam.getForceAspectRatio(), "camera defaults");
    check(cam.setNearClip(1).setFarClip(500).setFov(90) === cam && cam.getNearClip() === 1 && cam.getFarClip() === 500, "clip");
    check(close(cam.getImagePlaneDistance(VIEW), 50) && close(cam.getImagePlaneDistance(), of.getViewportHeight() / 2), "image plane");
    cam.setPosition(0, 0, 50);
    check(at(cam.worldToScreen({ x: 0, y: 0, z: 0 }, VIEW), 100, 50, cam.worldToScreen({ x: 0, y: 0 }, VIEW).z) &&
          (v => close(v.x, 130, 0.1) && close(v.y, 30, 0.1))(cam.worldToScreen({ x: 30, y: 20, z: 0 }, VIEW)), "world to screen");
    check(at(cam.screenToWorld(cam.worldToScreen({ x: 3, y: 4, z: 5 }, VIEW), VIEW), 3, 4, 5, 0.1) &&
          at(cam.cameraToWorld(cam.worldToCamera({ x: 3, y: 4, z: 5 })), 3, 4, 5, 0.1), "round trip");
    check(cam.setVFlip(true).isVFlipped() && close(cam.worldToScreen({ x: 0, y: 20 }, VIEW).y, 70, 0.1), "flip");
    cam.setVFlip(false);
    check(same(cam.getModelViewMatrix(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -50, 1]) && close(cam.getProjectionMatrix(VIEW)[5], 1) && close(cam.getProjectionMatrix(VIEW)[0], 0.5) &&
          cam.getProjectionMatrix().length === 16 && cam.getModelViewProjectionMatrix(VIEW).length === 16, "matrices");
    check(cam.setAspectRatio(1).getForceAspectRatio() && close(cam.getProjectionMatrix(VIEW)[0], 1) && !cam.setForceAspectRatio(false).getForceAspectRatio(), "aspect ratio");
    check(cam.setLensOffset({ x: 0.5, y: 0 }).getLensOffset() instanceof of.Vec2 && cam.getLensOffset().x === 0.5, "lens offset");
    check(new C().enableOrtho().getOrtho() && close(new C().enableOrtho().worldToScreen({ x: 10, y: 0 }, VIEW).x, 110, 0.1), "ortho");
    check(at(cam.setupPerspective(false, 90).getPosition(), of.getWidth() / 2, of.getHeight() / 2, of.getHeight() / 2, 1) && cam.getLensOffset().x === 0 && cam.setupPerspective().isVFlipped(), "setup");
    const portal = new C().setPosition(0, 0, 10).setupOffAxisViewPortal({ x: -5, y: 5, z: 0 }, { x: -5, y: -5, z: 0 }, { x: 5, y: -5, z: 0 });
    check(close(portal.getLensOffset().x, 0) && close(portal.getFov(), 2 * Math.atan(0.5) * 180 / Math.PI), "portal");
    // Earlier names
    check(close(new C().tilt(10).getPitchDeg(), 10) && close(new C().pan(10).getHeadingDeg(), 10) && close(new C().roll(10).getRollDeg(), 10) && at(new C().setPosition(1, 2, 3).reset().getPosition(), 0, 0, 0), "aliases");
}

function easyCams() {
    const cam = new E();
    check(cam instanceof C && cam instanceof N && cam.getMouseInputEnabled() && cam.getDistance() === 0 && cam.getDrag() > 0.89, "easy defaults");
    check(cam.setDistance(300) === cam && at(cam.getPosition(), 0, 0, 300) && cam.getDistance() === 300, "distance");
    check(cam.setTarget({ x: 300, y: 0, z: 300 }).getTarget() instanceof N && at(cam.getTarget().getPosition(), 300, 0, 300) && at(cam.getLookAtDir(), 1, 0, 0), "target");
    // The target is a position, so it does not depend on the node or its parent.
    const target = new N().setParent(new N().setPosition(0, 0, 100)).setPosition(5, 0, 0);
    for (let i = 0; i < 3; i++) cam.setTarget(target).setTarget(new N().setParent(new N()));
    cam.setTarget(target);
    target.getParent().destroy();
    check(at(cam.getTarget().getPosition(), 5, 0, 100), "target node");
    check(at(cam.reset().getPosition(), 0, 0, 300) && at(cam.getTarget().getPosition(), 0, 0, 0), "reset");

    check(cam.getTranslationKey() === "m" && cam.hasInteraction(E.TRANSFORM_TRANSLATE_XY, 0, 109), "translation key");
    check(cam.setTranslationKey("t").getTranslationKey() === "t" && cam.hasInteraction(E.TRANSFORM_TRANSLATE_XY, 0, 116) && !cam.hasInteraction(E.TRANSFORM_TRANSLATE_XY, 0, 109) &&
          cam.hasInteraction(E.TRANSFORM_ROTATE, 0), "change translation key");
    check(!cam.disableMouseMiddleButton().hasInteraction(E.TRANSFORM_TRANSLATE_XY, 1) && !cam.getMouseMiddleButtonEnabled() &&
          cam.enableMouseMiddleButton().enableMouseMiddleButton().hasInteraction(E.TRANSFORM_TRANSLATE_XY, 1), "middle button");
    cam.removeInteraction(E.TRANSFORM_TRANSLATE_Z, 2).addInteraction(E.TRANSFORM_ROTATE, 2);
    check(cam.hasInteraction(E.TRANSFORM_ROTATE, 2) && !cam.removeAllInteractions().hasInteraction(E.TRANSFORM_ROTATE, 2), "interactions");
    check(!cam.setTranslationKey("x").hasInteraction(E.TRANSFORM_TRANSLATE_XY, 0, 120), "removed interactions stay removed");
    check(cam.setDrag(0.5).getDrag() === 0.5 && cam.enableInertia().getInertiaEnabled() && !cam.disableInertia().getInertiaEnabled() && cam.setRelativeYAxis().getRelativeYAxis() &&
          at(cam.setUpAxis({ x: 0, y: 0, z: 1 }).getUpAxis(), 0, 0, 1) && !cam.disableMouseInput().getMouseInputEnabled() && cam.enableMouseInput().getMouseInputEnabled(), "settings");
    cam.setRotationSensitivity(1, 2, 3).setRotationSensitivity({ x: 1, y: 1, z: 1 }).setTranslationSensitivity(1, 2, 3).setTranslationSensitivity({ x: 1, y: 1 });
    check(cam.setControlArea(VIEW).getControlArea().width === 200 && cam.clearControlArea().getControlArea().width === of.getViewportWidth(), "control area");
    const copy = cam.clone();
    check(copy instanceof C && !(copy instanceof E) && same(copy.getModelViewMatrix(), cam.getModelViewMatrix()), "copy of an easy cam");
}

function rejected() {
    const n = new N(), c = new C(), e = new E();
    const bad = [() => new N(1), () => new C(c), () => new E({}), () => n.setPosition(1, 2), () => n.setPosition(NaN, 0, 0), () => n.setPosition(), () => n.setParent(), () => n.setParent({}),
                 () => n.setParent(c, 1), () => n.lookAt(), () => n.lookAt(1, 2), () => n.lookAt("a", 1, 2), () => n.setOrientation(1), () => n.setOrientation({ w: 1 }), () => n.setGlobalOrientation({ x: 1, y: 2, z: 3 }),
                 () => n.setScale("1"), () => n.rotateDeg(1), () => n.orbitDeg(1, 2), () => n.orbitDeg(1, 2, 3, 4), () => c.begin(1), () => c.begin({ x: 0, y: 0, width: 0, height: 10 }), () => c.setFov(Infinity),
                 () => c.setLensOffset(1), () => c.getProjectionMatrix({ x: 0, y: 0 }), () => c.worldToScreen(1, 2, 3), () => c.setVFlip(1), () => e.setDistance(0), () => e.setDistance(-1), () => e.setTarget(1),
                 () => e.setTranslationKey("ab"), () => e.setTranslationKey(109), () => e.addInteraction(9, 0), () => e.addInteraction(1, 0.5), () => e.hasInteraction(1), () => e.setControlArea(1), () => e.enableInertia(1)];
    for (const f of bad) {
        let error;
        try { f(); } catch (x) { error = x; }
        check(error instanceof TypeError, "accepted " + f);
    }
    for (const o of [n, c, e]) {
        o.destroy();
        o.destroy();
        check(message(() => o.getPosition()).includes("destroyed"), "destroyed");
    }
    check(message(() => c.begin()) === "Camera was destroyed" && message(() => e.getDistance()) === "EasyCam was destroyed", "destroyed camera");
    class Own extends of.Camera { constructor(x) { super(); this.setPosition(x, 0, 0); } }
    check(new Own(4).getX() === 4 && new Own(4) instanceof C, "subclass");
}

const canvas = new of.Fbo();
const plane = () => of.drawRectangle(-5, -5, 10, 10);
const pixel = (f, x = 50, y = 50) => {
    canvas.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    f();
    canvas.end();
    return canvas.readToPixels().getColor(x, y);
};

// Methods are C++ functions, also for subclasses.
function classes() {
    class Orbiter extends E { constructor() { super(); this.setDistance(50); } turn() { return this.panDeg(90); } }
    const o = new Orbiter();
    check(o instanceof C && o.getDistance() === 50 && o.turn() === o && o.getFov() === 60 && at(new N().lookAt(o).getLookAtDir(), 0, 0, -1) === at(new N().lookAt(o.getGlobalPosition()).getLookAtDir(), 0, 0, -1), "subclass");
    check(message(() => C.prototype.getFov.call(new N())) === "Expected a Camera object" && message(() => E.prototype.getDistance.call(new C())) === "Expected a EasyCam object" &&
          message(() => N.prototype.getX.call({})) === "Expected a Node object" && N.prototype.getX.call(new C().setPosition(4, 0, 0)) === 4, "wrong object");
    const n = new N(), c = new C(), gone = new N();
    check(message(() => n.setPosition({ get x() { n.destroy(); return 1; }, y: 2 })) === "Node was destroyed" &&
          message(() => c.worldToScreen({ get x() { c.destroy(); return 1; }, y: 2 }, VIEW)) === "Camera was destroyed" &&
          message(() => new N().lookAt(gone, { get x() { gone.destroy(); return 1; }, y: 2 })) === "Node was destroyed", "destroyed by getter");
}

function drawing() {
    const matrix = () => of.getCurrentMatrix(of.MATRIX_MODELVIEW), outside = matrix();
    const front = new C().setPosition(0, 0, 50), side = new C().setPosition(50, 0, 0).lookAt(0, 0, 0);
    check(message(() => front.end()).includes("begin()"), "end without begin");
    check(near(pixel(() => { front.begin(); plane(); front.end(); }), 255, 255, 255) && near(pixel(() => { side.begin(); plane(); side.end(); }), 0, 0, 0), "draw");
    // After end(), positions are in pixels again.
    check(near(pixel(() => { front.begin(); front.end(); of.drawRectangle(0, 0, 10, 10); }, 5, 5), 255, 255, 255), "view restored");
    // In an FBO, viewports count from the bottom, as with of.viewport().
    check(near(pixel(() => { front.begin({ x: 0, y: 0, width: 50, height: 50 }); plane(); front.end(); }, 25, 75), 255, 255, 255), "viewport");
    check(near(pixel(() => { front.begin(); side.begin(); side.end(); plane(); front.end(); }), 255, 255, 255), "nested");
    check(message(() => { front.begin(); side.begin(); front.end(); }).includes("inner Camera"), "wrong order");
    side.end();
    front.end();
    check(same(matrix(), outside), "matrix restored");

    // Transforms of nodes.
    const offset = new N().setPosition(0, 20, 0);
    const shift = () => { front.begin(); offset.transformGL(); plane(); offset.restoreTransformGL(); front.end(); };
    const y = Math.round(front.worldToScreen({ x: 0, y: 20, z: 0 }, { x: 0, y: 0, width: 100, height: 100 }).y);
    check(y > 0 && y < 50 && near(pixel(shift, 50, y), 255, 255, 255) && near(pixel(shift), 0, 0, 0), "transformGL");
    const lines = f => { pixel(f); let n = 0; const p = canvas.readToPixels(); for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) n += p.getColor(i, j).r > 20; return n; };
    check(lines(() => { front.begin(); offset.draw(); front.end(); }) > 20, "draw node");
    const seen = new C().setNearClip(5).setFarClip(20);
    check(lines(() => { front.begin(); seen.drawFrustum({ x: 0, y: 0, width: 100, height: 100 }); front.end(); }) > 20, "draw frustum");

    // The distance is right in the first frame, also without mouse input.
    for (const cam of [new E(), new E().disableMouseInput()]) {
        check(near(pixel(() => { cam.begin(); plane(); cam.end(); }), 255, 255, 255) && close(cam.getDistance(), cam.getImagePlaneDistance({ x: 0, y: 0, width: 100, height: 100 })), "automatic distance");
        cam.setDistance(20).begin().end();
        check(close(cam.getDistance(), 20), "own distance");
    }
    check(new E().setAutoDistance(false).begin().end().getDistance() === 0, "no automatic distance");
}

const open = new C().setPosition(0, 0, 50), left = new of.Fbo(), shown = new E();
let frames = 0, initial;
function draw() {
    const matrix = of.getCurrentMatrix(of.MATRIX_MODELVIEW);
    initial ??= matrix;
    check(same(matrix, initial) && close(of.getViewportWidth(), of.getWidth()), "view left open in frame " + frames);
    if (!frames) {
        canvas.allocate(100, 100);
        left.allocate(50, 50);
        nodes();
        looking();
        parents();
        cameras();
        easyCams();
        rejected();
        classes();
        drawing();
    }
    of.background(30);
    shown.begin();
    of.setColor(200, 80, 40);
    of.noFill();
    of.drawBox(200);
    of.fill();
    new N().setPosition(150, 0, 0).setScale(5).draw();
    shown.end();
    // Temporary cameras are released every frame, including their event listeners.
    for (let i = 0; i < 20; i++) new E().begin().end();
    frames++;
    if (frames === 60) {
        check(close(shown.getDistance(), shown.getImagePlaneDistance(), 1), "distance after updates");
        console.log("CAMERA PASS");
        of.exit();
    }
    // Views left open are closed in both orders.
    if (frames === 10) open.begin();
    if (frames === 20) { open.begin(); left.begin(); }
    if (frames === 30) { left.begin(); open.begin(); open.begin(); }
    if (frames === 40) { const gone = new C().begin(); gone.destroy(); }
}
