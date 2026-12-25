// Run with ofJsRuntime -f ofJsRuntime/tests/shader.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const near = (c, r, g, b, a = 255, d = 2) => [c.r - r, c.g - g, c.b - b, c.a - a].every(v => Math.abs(v) <= d);
const S = of.Shader;
const MODERN = true; // false tests OpenGL 2.1
const VERTEX = MODERN ? `#version 150
uniform mat4 modelViewProjectionMatrix;
in vec4 position;
in vec4 color;
out vec4 tint;
void main() { tint = color; gl_Position = modelViewProjectionMatrix * position; }` : `#version 120
varying vec4 tint;
void main() { tint = gl_Color; gl_Position = gl_ModelViewProjectionMatrix * gl_Vertex; }`;
// `body` assigns a vec4 named result.
const fragment = (declarations, body) => (MODERN ? "#version 150\nin vec4 tint;\nout vec4 outputColor;\n" : "#version 120\n#extension GL_ARB_texture_rectangle : enable\nvarying vec4 tint;\n") +
    declarations + "\nvoid main() { vec4 result; " + body + (MODERN ? " outputColor = result; }" : " gl_FragColor = result; }");
const settings = (declarations, body, rest) => ({ shaderSources: { [of.GL_VERTEX_SHADER]: VERTEX, [of.GL_FRAGMENT_SHADER]: fragment(declarations, body) }, ...rest });
const make = (...a) => {
    const shader = new S();
    check(shader.setup(settings(...a)), "setup " + a);
    return shader;
};
const canvas = new of.Fbo();
const drawn = f => {
    canvas.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    f();
    canvas.end();
    return canvas.readToPixels().getColor(5, 5);
};
const square = () => of.drawRectangle(0, 0, 10, 10);
const shade = (shader, f = () => {}) => drawn(() => { shader.begin(); f(); square(); shader.end(); });

function loading() {
    const shader = new S();
    check(!shader.isLoaded() && shader.unload() === shader && shader.getUniformLocation("a") === -1, "empty");
    for (const f of [() => shader.begin(), () => shader.setUniform1f("a", 1), () => shader.setUniform2fv("a", [1, 2]), () => shader.setUniformMatrix4f("a", of.getCurrentMatrix(of.MATRIX_MODELVIEW)),
                     () => shader.getAttributeLocation("a"), () => shader.setAttribute1f(0, 1), () => shader.printActiveUniforms(), () => shader.getShaderSource(of.GL_VERTEX_SHADER),
                     () => shader.setUniformTexture("a", new of.Texture().allocate(1, 1), 1)])
        check(message(f) === "Shader is not loaded", "empty " + f);
    check(message(() => shader.end()).includes("begin()"), "end without begin");

    if (MODERN) {
        // Files, relative to this script.
        check(shader.load(__dirname + "/texture") && shader.isLoaded() && shader.getUniformLocation("values") >= 0, "load base name");
        check(shader.load(__dirname + "/texture.vert", __dirname + "/texture.frag"), "load again");
        check(shader.setup({ shaderFiles: { [of.GL_VERTEX_SHADER]: __dirname + "/texture.vert" }, shaderSources: { [of.GL_FRAGMENT_SHADER]: fragment("", "result = vec4(0.0, 1.0, 0.0, 1.0);").replace("in vec4 tint;", "") } }) &&
              near(shade(shader), 0, 255, 0), "file and source");
    }
    // Loading reports every failure and leaves an unloaded shader.
    for (const [name, f] of Object.entries({
        missing: () => shader.load("no-such-shader"),
        "missing fragment file": () => shader.load(__dirname + "/texture.vert", "no-such-shader.frag"),
        folder: () => shader.load(__dirname, __dirname),
        syntax: () => shader.setup(settings("", "result = nonsense;")),
        link: () => shader.setup(settings((MODERN ? "in" : "varying") + " vec4 missingInput;", "result = missingInput;")),
    })) {
        check(shader.setup(settings("", "result = tint;")) && shader.isLoaded(), "before " + name);
        check(f() === false && !shader.isLoaded(), "failure: " + name);
    }
    for (let i = 0; i < 30; i++) shader.setup(settings("", "result = tint;"));

    // Defines, includes and the stored source.
    const defines = "#define COUNT 1\n#define LEVEL 0.1";
    const configured = make(defines, "result = vec4(float(COUNT) / 10.0, LEVEL, 0.0, 1.0);", { intDefines: { COUNT: 5 }, floatDefines: { LEVEL: 0.25 }, bindDefaults: undefined });
    check(near(shade(configured), 128, 64, 0), "defines");
    check(configured.getShaderSource(of.GL_FRAGMENT_SHADER).includes("#define COUNT 5"), "source");
    const included = make('#pragma include "color.glsl"', "result = shared();", { sourceDirectoryPath: __dirname });
    check(near(shade(included), 51, 102, 153), "include");

    let rejected = 0;
    const source = { [of.GL_VERTEX_SHADER]: VERTEX };
    const bad = [() => new S("a"), () => shader.load(), () => shader.load(1), () => shader.load("a", "b", "c", "d"), () => shader.setup(), () => shader.setup({}), () => shader.setup({ vertex: "a" }),
                 () => shader.setup({ shaderSources: { 5: "a" } }), () => shader.setup({ shaderSources: source, shaderFiles: { [of.GL_VERTEX_SHADER]: "a" } }), () => shader.setup({ shaderSources: { [of.GL_VERTEX_SHADER]: 1 } }),
                 () => shader.setup({ shaderSources: source, intDefines: { A: 1.5 } }), () => shader.setup({ shaderSources: source, floatDefines: { "a b": 1 } }), () => shader.setup({ shaderSources: source, toString: 1 }),
                 () => configured.setUniform1f("a"), () => configured.setUniform1f("a", NaN), () => configured.setUniform1f(1, 1), () => configured.setUniform1i("a", true), () => configured.setUniform2f("a", { x: 1 }),
                 () => configured.setUniform3f("a", 1, 2), () => configured.setUniform2fv("a", [1, 2, 3]), () => configured.setUniform1fv("a", []), () => configured.setUniform1fv("a", ["1"]), () => configured.setUniform1fv("a", 1),
                 () => configured.setUniform1iv("a", [0.5]), () => configured.setUniformMatrix4f("a", [1, 2, 3]), () => configured.getShaderSource(1), () => configured.setAttribute1f(-1, 1)];
    bad.forEach((f, i) => { try { f(); } catch (e) { if (e instanceof TypeError) rejected++; else console.log("not a TypeError: " + i + " " + e.message); } });
    check(rejected === bad.length, `invalid arguments ${rejected} of ${bad.length}`);
    shader.destroy();
    check(message(() => shader.isLoaded()) === "Shader was destroyed", "destroyed");
}

function uniforms() {
    const color = make("uniform vec4 v;", "result = v;");
    const forms = {
        "4f": () => color.setUniform4f("v", 0.2, 0.4, 0.6, 1), "vec4": () => color.setUniform4f("v", { x: 0.2, y: 0.4, z: 0.6, w: 1 }),
        "color": () => color.setUniform4f("v", new of.Color(51, 102, 153)), "4fv": () => color.setUniform4fv("v", new Float32Array([0.2, 0.4, 0.6, 1]))
    };
    for (const [name, f] of Object.entries(forms)) {
        color.setUniform4f("v", 0, 0, 0, 0);
        check(near(shade(color, f), 51, 102, 153), name);
    }
    const three = make("uniform vec3 v;", "result = vec4(v, 1.0);");
    for (const f of [() => three.setUniform3f("v", 0.2, 0.4, 0.6), () => three.setUniform3f("v", new of.Vec3(0.2, 0.4, 0.6)), () => three.setUniform3f("v", new of.Color(51, 102, 153)), () => three.setUniform3fv("v", [0.2, 0.4, 0.6])]) {
        three.setUniform3f("v", 0, 0, 0);
        check(near(shade(three, f), 51, 102, 153), "vec3 " + f);
    }
    const mixed = make("uniform float a; uniform vec2 b; uniform int i; uniform bool on; uniform vec2 c;", "result = vec4(a, b, 1.0) * float(i) / 2.0; if (on) result = vec4(c, 0.0, 1.0);");
    const fill = on => () => mixed.setUniform1f("a", 0.2).setUniform2f("b", new of.Vec2(0.4, 0.6)).setUniform1i("i", 2.9).setUniform1i("on", on).setUniform2f("c", 1, 0.2).setUniform1f("unknown", 1);
    check(near(shade(mixed, fill(0)), 51, 102, 153) && near(shade(mixed, fill(1)), 255, 51, 0), "mixed");
    const ints = make("uniform ivec2 a; uniform ivec3 b; uniform ivec4 c;", "result = vec4(vec3(a.y, b.z, c.w) / 10.0, 1.0);");
    check(near(shade(ints, () => ints.setUniform2i("a", 0, 2).setUniform3i("b", 0, 0, 4).setUniform4i("c", 0, 0, 0, 6)), 51, 102, 153), "ints");
    check(near(shade(ints, () => ints.setUniform2iv("a", [0, 1]).setUniform3iv("b", new Int32Array([0, 0, 2])).setUniform4iv("c", [0, 0, 0, 3])), 26, 51, 77), "int vectors");

    // Arrays and matrices, column by column.
    const arrays = make("uniform float f[3]; uniform vec2 p[2]; uniform int n[2];", "result = vec4(f[0] + f[2], p[1], 1.0) * float(n[1]);");
    check(near(shade(arrays, () => arrays.setUniform1fv("f", [0.1, 9, 0.1]).setUniform2fv("p", [9, 9, 0.4, 0.6]).setUniform1iv("n", [7, 1])), 51, 102, 153), "arrays");
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const matrices = make("uniform mat4 m[2]; uniform mat3 n;", "result = vec4(m[1][3][0], n[1][0], n[0][1], 1.0);");
    const shifted = [...identity];
    shifted[12] = 0.2;
    check(near(shade(matrices, () => matrices.setUniformMatrix4f("m", new Float32Array([...identity, ...shifted])).setUniformMatrix3f("n", [0, 0.6, 0, 0.4, 0, 0, 0, 0, 0])), 51, 102, 153), "matrices");
    check(arrays.getUniformLocation("f") >= 0 && arrays.getUniformLocation("missing") === -1, "locations");

    // Uniforms set outside begin() and end(), or inside another shader, reach their own shader.
    color.setUniform4f("v", 1, 0, 0, 1);
    three.setUniform3f("v", 0, 1, 0);
    check(near(shade(color, () => three.setUniform3f("v", 0, 0, 1)), 255, 0, 0) && near(shade(three), 0, 0, 255), "uniforms of other shaders");
    const texture = new of.Texture().loadData(new Uint8Array([51, 102, 153, 255]), 1, 1);
    const sampler = MODERN ? make("uniform sampler2DRect t;", "result = texture(t, vec2(0.5));") : make("uniform sampler2DRect t;", "result = texture2DRect(t, vec2(0.5));");
    sampler.setUniformTexture("t", texture, 3);
    check(near(shade(sampler), 51, 102, 153), "texture outside begin()");
}

function drawing() {
    const flat = (r, g, b) => make("", `result = vec4(${[r, g, b].map(v => v.toFixed(1))}, 1.0);`);
    const red = flat(1, 0, 0), green = flat(0, 1, 0);
    const plain = () => { of.setColor(255); return near(drawn(square), 255, 255, 255); };
    check(near(shade(red), 255, 0, 0) && plain(), "after end");
    // After an inner shader ends, drawing continues with the outer one.
    check(near(drawn(() => { red.begin(); green.begin(); square(); green.end(); square(); red.end(); }), 255, 0, 0) && plain(), "nested");
    check(near(drawn(() => { red.begin(); red.begin(); red.end(); square(); red.end(); }), 255, 0, 0) && plain(), "same shader twice");
    check(near(drawn(() => { red.begin(); green.begin(); green.end(); red.end(); square(); }), 255, 255, 255), "closed");
    const inner = new of.Fbo().allocate(10, 10);
    check(near(drawn(() => { red.begin(); inner.begin(); square(); inner.end(); square(); red.end(); }), 255, 0, 0) && near(inner.readToPixels().getColor(5, 5), 255, 0, 0) && plain(), "with FBO");
    red.begin();
    green.begin();
    check(message(() => red.end()).includes("inner") && message(() => red.unload()).includes("end()") && message(() => green.load("a")).includes("end()"), "open shaders");
    green.end();
    red.end();
    // The renderer must not use a released shader.
    let temporary = flat(0, 0, 1);
    check(near(drawn(() => { temporary.begin(); temporary.destroy(); temporary = null; for (let i = 0; i < 50; i++) flat(0, 1, 1); square(); }), 0, 0, 255), "released while open");

    if (MODERN) {
        const attribute = make("", "result = tint;");
        const location = attribute.getAttributeLocation("color");
        // Rectangles have no vertex colors, so the constant value is used.
        check(location >= 0 && attribute.getAttributeLocation("missing") === -1 && near(shade(attribute, () => attribute.setAttribute4f(location, 0.2, 0.4, 0.6, 1)), 51, 102, 153), "attribute");
        const geometry = new S();
        const pieces = settings("", "result = vec4(1.0, 0.0, 1.0, 1.0);").shaderSources;
        pieces[of.GL_FRAGMENT_SHADER] = pieces[of.GL_FRAGMENT_SHADER].replace("in vec4 tint;\n", "");
        pieces[of.GL_GEOMETRY_SHADER] = `#version 150
layout(triangles) in;
layout(triangle_strip, max_vertices = 3) out;
void main() { for (int i = 0; i < 3; i++) { gl_Position = gl_in[i].gl_Position; EmitVertex(); } EndPrimitive(); }`;
        check(geometry.setup({ shaderSources: pieces }) && near(shade(geometry), 255, 0, 255), "geometry shader");
        geometry.printActiveUniforms().printActiveAttributes();
    }
}

let frames = 0;
const broken = new S();
function draw() {
    if (!frames) {
        canvas.allocate(10, 10);
        loading();
        uniforms();
        drawing();
        check(broken.setup(settings("", "result = vec4(1.0, 0.0, 0.0, 1.0);")), "broken");
    }
    of.background(40);
    of.setColor(255);
    of.drawRectangle(20, 20, 40, 40);
    if (frames === 3) check(near(new of.Image().grabScreen(30, 30, 1, 1).getColor(0, 0), 255, 255, 255), "shader left open by an exception");
    // Temporary shaders are released every frame.
    make("", "result = tint;");
    if (++frames === 2) {
        canvas.begin();
        broken.begin();
        throw Error("expected error");
    }
    if (frames < 30) return;
    console.log("SHADER PASS");
    of.exit();
}
