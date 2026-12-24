// Run with ofJsRuntime -f ofJsRuntime/tests/color.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
function setup() {
    const C = of.Color;
    check(C.limit() === 255 && new C().getHex() === 0xffffff, "white default");
    check(new C(40).toHexString() === "#282828", "gray");
    check(new C(40, 100).a === 100, "gray alpha");
    const c = new C([10, 20, 30, 40]);
    check(new C(c).a === 40 && new C(c, 9).a === 9, "copy constructors");
    check(c.getHex() === 0x0a141e && c.getLightness() === 20, "channels");
    check(c.set(1, 2, 3).setHex(0xff0000, 128) === c && c.a === 128, "chain");
    check(c.getHsb() instanceof of.Vec3 && c.getNormalizedHsb().z === 1, "HSB vectors");
    check(C.fromHsb(85, 255, 255).getHex() === 0x00ff00, "native HSB");
    check(C.fromHSB(120, 1, 1).getHex() === 0x00ff00, "legacy HSB");
    check(C.fromHexString("#ffeedd").toHex() === 0xffeedd, "legacy hex");
    check(C.fromHex(0xff0000, 12).a === 12, "hex alpha");
    c.setNormalizedHsb(new of.Vec3(0, 1, 1));
    check(c.getBrightness() === 255 && c.getSaturation() === 255, "normalized setter");
    check(c.setHsb({x:0, y:255, z:255}).getHueAngle() === 0, "vector setter");
    check(new C(1, 2, 3, undefined).a === 255, "omitted alpha");
    check(c.set(300, -10, 5).r === 255 && c.g === 0, "saturating channels");
    check(new C(0).lerpInPlace({r:400, g:0, b:0}, 1).r === 255, "saturating target");
    let rejected = 0;
    for (const bad of [() => c.setHue(256), () => c.setHsb({x:300, y:1, z:1}),
                       () => c.setHex(-1), () => new C("red"), () => c.set()]) {
        try { bad(); } catch (e) { if (e instanceof TypeError) rejected++; }
    }
    check(rejected === 5, "invalid arguments");
    const red = C.red;
    check(red.getInverted().getHex() === 0x00ffff && red.r === 255, "copy");
    check(red.invert() === red && C.red.r === 255, "named color isolation");
    const black = C.black;
    check(black.getNormalized().r === 0, "normalize black");
    check(black.lerp(C.white, .5).r === 127.5 && black.r === 0, "legacy lerp");
    check(black.lerpInPlace(C.white, .5).r === 127, "native lerp");
    const bright = new C(300, -10, 0);
    check(bright.clamp().r === 255 && bright.r === 300, "legacy clamp");
    check(bright.clampInPlace().g === 0 && bright.r === 255, "native clamp");
    of.background(C.orange);
    check(of.getBackgroundColor() instanceof C, "graphics integration");
    of.setColor(C.cornflowerBlue);
    console.log("COLOR PASS");
    of.exit();
}
