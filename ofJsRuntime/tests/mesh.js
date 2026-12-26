// Run with ofJsRuntime -f ofJsRuntime/tests/mesh.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const near = (a, b) => Math.abs(a - b) < 0.01;
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const quad = () => new of.Mesh("triangles", [{x:0, y:0}, {x:10, y:0}, {x:10, y:10}, {x:0, y:10}]).addIndices([0, 1, 2, 0, 2, 3]);
function setup() {
    const M = of.Mesh;
    check(new M().getMode() === of.PRIMITIVE_TRIANGLES && new M("line_loop").getMode() === of.PRIMITIVE_LINE_LOOP, "modes");
    check(new M(undefined).getNumVertices() === 0 && new M().setMode(of.PRIMITIVE_POINTS).getMode() === of.PRIMITIVE_POINTS, "mode constants");

    const m = new M();
    check(m.addVertex(1, 2).addVertex(1, 2, 3).addVertex({x:4, y:5}).addVertices([new of.Vec3(6, 7, 8)]) === m, "chaining");
    check(m.getNumVertices() === 4 && m.getVertex(1).z === 3 && m.getVertices()[3] instanceof of.Vec3, "vertices");
    m.setVertex(0, {x:9, y:9, z:9}).removeVertices(1, 3).removeVertex(1);
    check(m.getVertices().length === 1 && m.getVertex(0).x === 9, "vertex edits");
    m.addNormal(0, 0).addNormal(new of.Vec3(0, 1, 0)).addNormals([{x:1, y:0}]).setNormal(2, {x:0, y:0, z:-1});
    check(m.getNormal(0).z === 1 && m.getNormal(2).z === -1 && m.getNormals().length === 3, "normals");
    m.addTexCoord(0.25, 0.5).addTexCoord({x:1, y:2}).addTexCoords([new of.Vec2(3, 4)]).setTexCoord(0, {x:0.5, y:0});
    check(m.getTexCoord(0).x === 0.5 && m.getTexCoords()[2].y === 4 && m.getTexCoord(1) instanceof of.Vec2, "texture coordinates");
    check(m.removeTexCoords(1, 3).getNumTexCoords() === 1, "remove last texture coordinates");

    // Separate channels are 0-1 floats, color objects have 0-255 components.
    m.addColor(1, 0.5, 0).addColor(new of.Color(10, 20, 30, 40)).addColors([{r:1, g:2, b:3}]).setColor(2, {r:300, g:-1, b:0});
    check(m.getColor(0).r === 255 && m.getColor(0).g === 128 && m.getColor(0).a === 255, "float channels");
    check(m.getColor(1) instanceof of.Color && m.getColor(1).b === 30 && m.getColor(1).a === 40, "color objects");
    check(m.getColors()[2].r === 255 && m.getColors()[2].g === 0, "clamped color");
    const ramp = new M().addColors(Array.from({length: 256}, (_, i) => ({r:i, g:i, b:i})));
    check(ramp.getColors().every((c, i) => c.r === i), "color round trip");

    const q = quad();
    check(q.getIndices().join() === "0,1,2,0,2,3" && q.setIndex(5, 1).getIndex(5) === 1, "indices");
    check(q.removeIndex(5).removeIndices(3, 5).addTriangle(0, 2, 3).getNumIndices() === 6, "index edits");
    check(near(q.getCentroid().x, 5), "centroid");
    check(q.getFaceNormals(true).length >= 6 && near(q.getFaceNormals()[3].z, 1), "face normals");
    check(quad().append(quad()).getIndex(6) === 4, "append");
    check(q.append(q).getNumVertices() === 8 && Math.max(...q.getIndices()) === 7, "append to itself");
    check(q.mergeDuplicateVertices().getNumVertices() === 4, "merge");
    check(q.flatNormals().getNumVertices() === q.getNumIndices() && near(Math.abs(q.getNormal(0).z), 1), "flat normals");
    const smooth = quad().smoothNormals(10);
    check(smooth.getNumVertices() === 6 && near(smooth.getNormal(0).z, 1), "smooth normals");
    check(smooth.append(quad().smoothNormals(10)).smoothNormals(10).getNumVertices() === 12, "smooth after append");
    check(smooth.clear().smoothNormals(10).flatNormals().getNumVertices() === 0, "empty normals");
    const tinted = quad().setColorForIndices(0, 3, of.Color.red);
    check(tinted.getNumColors() === 4 && tinted.getColor(1).g === 0 && tinted.getColor(3).g === 255, "color for indices");
    const pair = quad().append(quad());
    const part = pair.getMeshForIndices(6, 12);
    check(part.getNumVertices() === 4 && part.getIndices().join() === "0,1,2,0,2,3", "mesh for indices");
    check(pair.getMeshForIndices(0, 6, 0, 4).getNumVertices() === 4, "mesh for vertex range");

    const solids = [M.plane(10, 10), M.sphere(10), M.icosahedron(10), M.icosphere(10, 2), M.cylinder(10, 20),
                    M.cylinder(10, 20, 8, 1, 0, false), M.cone(10, 20), M.box(10, 10, 10), M.axis(5)];
    check(solids.every(s => s instanceof M && s.getNumVertices() > 0), "primitives");
    check(solids.every(s => s.getVertices().every(p => Number.isFinite(p.x + p.y + p.z))), "finite primitives");
    check(M.sphere(10, 6, of.PRIMITIVE_TRIANGLES).getMode() === of.PRIMITIVE_TRIANGLES, "primitive mode");
    check(M.sphere(10).getVertices().every(p => near(Math.hypot(p.x, p.y, p.z), 10)), "sphere radius");
    check(M.axis().getColor(0).r === 255 && M.axis().getMode() === of.PRIMITIVE_LINES, "axis");

    const flags = new M().disableColors().disableNormals().disableTextures().disableIndices();
    check(!flags.usingColors() && !flags.usingNormals() && !flags.usingTextures() && !flags.usingIndices(), "flags");
    check(flags.enableColors().usingColors() && !flags.clone().usingNormals(), "clone");

    const file = "ofxChoc-mesh-test.ply";
    quad().addColors([of.Color.red, of.Color.green, of.Color.blue, of.Color.white]).save(file);
    const loaded = new M().load(file);
    check(loaded.getIndices().join() === "0,1,2,0,2,3" && loaded.getVertex(2).y === 10 && loaded.getColor(2).b === 255, "save and load");

    // These native calls read out of bounds, clear the mesh or never return.
    const plain = new M("triangles", [{x:0, y:0}, {x:1, y:0}, {x:0, y:1}]);
    for (const f of [() => plain.smoothNormals(10), () => plain.flatNormals(), () => plain.mergeDuplicateVertices()])
        check(message(f).includes("setupIndicesAuto"), "missing indices");
    check(plain.getNumVertices() === 3 && plain.setupIndicesAuto().flatNormals().getNumNormals() === 3, "automatic indices");
    const broken = quad().removeVertex(3);
    for (const f of [() => broken.draw(), () => broken.drawWireframe(), () => broken.flatNormals(), () => broken.getFaceNormals(),
                     () => broken.mergeDuplicateVertices(), () => broken.setColorForIndices(0, 6, of.Color.red), () => broken.save(file)])
        check(message(f) === "Mesh indices refer to missing vertices", "missing vertices");
    check(message(() => quad().addColor(1, 1, 1).smoothNormals(1)).includes("fewer"), "missing colors");
    check(message(() => quad().addIndex(0).flatNormals()).includes("three indices"), "incomplete triangle");

    let rejected = 0;
    const bad = [() => new M("quads"), () => new M(12), () => new M("constructor"), () => m.addVertex(1), () => m.addVertex(1, NaN),
                 () => m.addVertices([1, 2, 3]), () => m.addVertices([, {x:1, y:1}]), () => m.addIndex(-1), () => m.addIndex(1.5),
                 () => m.addIndices(["0"]), () => m.getVertex(1), () => m.setVertex(1, {x:0, y:0}), () => m.removeVertices(1, 0),
                 () => m.getIndex(0), () => m.addColor("red"), () => m.addColor(1, 1), () => m.append({}), () => m.draw(3),
                 () => M.plane(1, 1, 1, 1), () => M.sphere(1, 0), () => M.icosphere(1, 9), () => M.box(1, 1, 1, -1),
                 () => quad().getMeshForIndices(0, 7), () => quad().getMeshForIndices(6, 6), () => m.load()];
    for (const f of bad) try { f(); } catch (e) { if (e instanceof TypeError) rejected++; }
    check(rejected === bad.length, "invalid arguments " + rejected);

    // Typed arrays contain the data of the whole mesh.
    const t = new M("triangles");
    check(t.getVertexData() instanceof Float32Array && t.getVertexData().length === 0 && t.getIndexData().length === 0, "no data");
    check(t.setVertexData(new Float32Array([0, 1, 2, 3, 4, 5])) === t && t.getVertices()[1].y === 4, "vertex data");
    check(t.setVertexData(new Float32Array([9, 0, 1, 2, 3, 4, 5]).subarray(1)).getVertexData().join() === "0,1,2,3,4,5", "part of a typed array");
    check(t.setColorData(new Float32Array([1, 0, 0.5, 1])).getColor(0).b === 128 && t.getColorData()[2] === 0.5, "color data");
    check(t.setTexCoordData(new Float32Array([0.5, 1])).getTexCoord(0).y === 1 && t.getTexCoordData().length === 2, "texture coordinate data");
    check(t.setNormalData(new Float32Array([0, 0, 1])).getNormal(0).z === 1 && t.getNormalData().length === 3, "normal data");
    check(t.setIndexData(new Uint32Array([0, 1, 1])).getIndices().join() === "0,1,1" && t.getIndexData() instanceof Uint32Array, "index data");
    const copied = t.getVertexData();
    copied[0] = 7;
    check(t.getVertex(0).x === 0 && t.setVertexData(copied).getVertex(0).x === 7, "copied data");
    for (const wrong of [new Float32Array(4), new Float32Array([1, NaN, 2]), new Uint32Array(3), [1, 2, 3], undefined])
        check(message(() => t.setVertexData(wrong)) === "Invalid arguments for Mesh.setVertexData", "wrong data");
    check(message(() => t.setIndexData(new Float32Array(3))) === "Invalid arguments for Mesh.setIndexData", "wrong index data");
    check(t.setVertexData(new Float32Array(0)).getNumVertices() === 0, "empty data");

    // Native methods check the object and what getters of the arguments do.
    check(message(() => m.getVertex.call(new of.Pixels(), 0)) === "Expected a Mesh object", "wrong object");
    check(message(() => m.addVertex({ x: 1, get y() { throw Error("getter"); } })) === "getter", "getter that throws");
    const gone = quad();
    check(message(() => gone.setVertex(0, { x: 1, get y() { gone.destroy(); return 1; } })) === "Mesh was destroyed", "getter that destroys");
    const shrinking = [{x:1, y:1}, { x: 1, get y() { shrinking.length = 0; return 1; } }, {x:1, y:1}];
    check(message(() => m.addVertices(shrinking)) === "Invalid arguments for Mesh.addVertices", "getter that shrinks an array");
    class Named extends M { constructor(name) { super("lines"); this.name = name; } }
    const named = new Named("a").addVertex(1, 2);
    check(named instanceof Named && named.name === "a" && named.getMode() === of.PRIMITIVE_LINES && named.getNumVertices() === 1, "subclass");

    m.destroy();
    check(message(() => m.draw()) === "Mesh was destroyed", "destroyed");
}

const lines = [1, 2, 3, 5, 1001].map(n => new of.Mesh("lines", Array.from({length: n}, (_, i) => ({x: 20 + i, y: 20 + i % 2 * 50}))));
let frames = 0;
function draw() {
    of.background(0);
    for (const line of lines) {
        // An unpaired last point is ignored.
        line.draw();
        line.clone().setupIndicesAuto().addColor(1, 0, 0).draw();
    }
    of.translate(200, 200);
    // Temporary meshes are released every frame.
    for (let i = 0; i < 20; i++) {
        const ball = of.Mesh.sphere(100, 80);
        ball.addColor(1, 0, 0).draw(); // too few colors, drawn without them
        ball.drawWireframe().drawVertices().drawFaces().draw(of.MESH_WIREFRAME);
    }
    if (++frames < 90) return;
    console.log("MESH PASS");
    of.exit();
}
