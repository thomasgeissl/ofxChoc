// Run with ofJsRuntime -f ofJsRuntime/tests/math.js
function check(value, label) {
    if (!value) throw Error(label);
}
function near(a, b) { return Math.abs(a - b) < 1e-5; }

check(of.map(2, 0, 1, 0, 10) === 20, "default clamp");
check(of.map(2, 0, 1, 0, 10, true) === 10, "explicit clamp");
check(of.norm(2, 0, 4) === of.normalize(2, 0, 4), "legacy alias");
check(of.dist(0, 0, 3, 4) === 5 && of.dist(0, 0, 0, 1, 2, 2) === 3, "dist");
check(of.wrapDegrees(190) === -170 && near(of.wrapRadians(2*Math.PI), 0), "defaults");
check(of.min(2, 3) === 2 && of.max(-2, -3) === -2, "numeric templates");
check(of.isFloatEqual(1, 1) && of.inRange(1, 0, 2), "boolean");
check(near(of.interpolateCosine(0, 1, 0.5), 0.5), "interpolation");
of.setRandomSeed(10);
const sample = of.random();
check(sample >= 0 && sample <= 1 && of.random(3, 4) >= 3, "random");
for (const noise of [of.noise, of.signedNoise]) {
    check(Number.isFinite(noise(.1)), "noise");
    check(noise(new of.Vec2(.1, .2)) === noise(.1, .2), "vec2");
    check(noise(new of.Vec3(.1, .2, .3)) === noise(.1, .2, .3), "vec3");
    check(noise({x:.1,y:.2,z:.3,w:.4}) === noise(.1,.2,.3,.4), "vec4");
}
const a = new of.Vec2(0, 0), b = new of.Vec2(2, 2);
const c = new of.Vec2(0, 2), d = new of.Vec2(2, 0);
const p = of.lineSegmentIntersection(a,b,c,d);
check(p instanceof of.Vec2 && p.x === 1 && p.y === 1, "intersection");
check(of.lineSegmentIntersection(a,c,b,d) === null, "parallel");
check(of.bezierPoint(a,b,c,d,0).x === 0, "bezier");
for (const invalid of [() => of.noise(), () => of.dist("0",0,3,4), () => of.nextPow2(2**31)]) {
    let rejected = false;
    try { invalid(); } catch (_) { rejected = true; }
    check(rejected, "invalid arguments");
}
check(of.noise({ x: .1, y: .2 }) === of.noise(.1, .2) && of.noise({ x: .1, y: .2, z: .3 }) === of.noise(.1, .2, .3) && of.noise({ x: .1, y: .2, z: .3, w: .4 }) === of.noise(.1, .2, .3, .4), "noise at points");
console.log("MATH PASS");
