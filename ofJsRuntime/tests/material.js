// Run with ofJsRuntime -f ofJsRuntime/tests/material.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const close = (a, b, d = 0.01) => Math.abs(a - b) <= d;
const rgb = (c, r, g, b, d = 3) => close(c.r, r, d) && close(c.g, g, d) && close(c.b, b, d);
const L = of.Light, M = of.Material, black = new of.Color(0), white = new of.Color(255);
const red = new of.Color(255, 0, 0), green = new of.Color(0, 255, 0), blue = new of.Color(0, 0, 255);
const cam = new of.Camera().setPosition(0, 0, 100);
const programmable = M.isPBRSupported();
let fbo;

// The color in the middle of a large plane that faces the camera.
function render(material, draw = () => of.drawPlane(0, 0, 0, 200, 200)) {
    fbo.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    cam.begin(new of.Rect(0, 0, 64, 64));
    material?.begin();
    draw();
    material?.end();
    cam.end();
    fbo.end();
    return fbo.readToPixels().getColor(32, 32);
}
const show = c => [c.r, c.g, c.b].join();
const matte = color => new M().setup({ diffuse: color, ambient: black, specular: black });
function texture(color) {
    const pixels = new of.Pixels();
    pixels.allocate(4, 4, of.PIXELS_RGB);
    pixels.setColor(color);
    const t = new of.Texture();
    t.loadData(pixels);
    return t;
}

function lights() {
    const l = new L();
    check(l instanceof of.Node && l.getIsPointLight() && l.getType() === of.LIGHT_POINT && !l.getIsEnabled() && l.getLightID() === -1, "light defaults");
    check(l.setDiffuseColor(new of.Color(100.5, 20, 510)) === l && rgb(l.getDiffuseColor(), 100.5, 20, 510, 0.01) && l.getDiffuseColor() instanceof of.Color, "light color");
    check(l.setAmbientColor({ r: 1, g: 2, b: 3 }).getAmbientColor().a === 255 && rgb(l.setSpecularColor(red).getSpecularColor(), 255, 0, 0), "light colors");
    check(l.setSpotlight(30, 2).getIsSpotlight() && l.getType() === of.LIGHT_SPOT && l.getSpotlightCutOff() === 30 && l.getSpotConcentration() === 2, "spotlight");
    check(l.setAttenuation(1, 2, 3).getAttenuationLinear() === 2 && l.getAttenuationQuadratic() === 3 && l.setAttenuation().getAttenuationConstant() === 1, "attenuation");
    const parent = new of.Node().setPosition(0, 0, 5), copy = l.setPosition(1, 2, 3).setParent(parent).enable().clone();
    check(copy.getIsSpotlight() && copy.getSpotlightCutOff() === 30 && rgb(copy.getDiffuseColor(), 100.5, 20, 510, 0.01) && copy.getParent() === parent &&
          copy.getX() === 1 && copy.getIsEnabled() && copy.getLightID() !== l.getLightID(), "light clone");
    check(l.setDirectional().getIsDirectional() && l.setAreaLight(10, 20).getIsAreaLight() && l.getType() === of.LIGHT_AREA && l.setPointLight().getIsPointLight(), "light types");
    check(!l.disable().getIsEnabled() && copy.getIsEnabled(), "clones are independent");
    for (const bad of [() => l.setSpotlight(91), () => l.setSpotConcentration(129), () => l.setAreaLight(0, 1), () => l.setDiffuseColor(1), () => l.setAttenuation(-1)])
        check(message(bad).startsWith("Invalid arguments for Light."), "invalid light argument");
    of.setGlobalAmbientColor(new of.Color(51, 0, 300));
    check(rgb(of.getGlobalAmbientColor(), 51, 0, 255) && of.getGlobalAmbientColor() instanceof of.Color, "global ambient");
    of.setGlobalAmbientColor(black);
}

function settings() {
    const m = new M(), s = m.getSettings();
    check(rgb(s.diffuse, 204, 204, 204, 0.001) && s.diffuse instanceof of.Color && s.shininess === 0.2 && s.isPbr === false && s.texCoordScale.x === 1 && s.postFragment === "", "material defaults");
    check(m.setup({ diffuse: red }) === m && !m.isPBR() && rgb(m.getDiffuseColor(), 255, 0, 0), "Phong setup");
    check(m.setup({ shininess: 64 }).getShininess() === 64 && rgb(m.getDiffuseColor(), 204, 204, 204), "setup resets the other values");
    m.setColors(red, green, blue, { r: 1, g: 2, b: 3 }).setTexCoordScale(2, 3);
    const again = new M().setup(m.getSettings());
    check(JSON.stringify(again.getSettings()) === JSON.stringify(m.getSettings()) && rgb(again.getAmbientColor(), 0, 255, 0) && again.getSettings().texCoordScale.y === 3, "settings round trip");
    const copy = m.clone().setDiffuseColor(blue);
    check(rgb(m.getDiffuseColor(), 255, 0, 0) && rgb(copy.getDiffuseColor(), 0, 0, 255), "material clone");
    check(M.getUniformName(of.MATERIAL_TEXTURE_NORMAL) === "tex_normal" && M.getTextureTypeAsString(of.MATERIAL_TEXTURE_CLEARCOAT_NORMAL) === "CLEARCOAT_NORMAL", "texture names");
    check(m.isPBRTexture(of.MATERIAL_TEXTURE_METALLIC) && !m.isPBRTexture(of.MATERIAL_TEXTURE_DIFFUSE), "PBR textures");
    check(m.addShaderDefine("A", "1").getDefinesString().includes("#define A 1\n") && m.removeShaderDefine("A") && !m.removeShaderDefine("A") && !m.getDefinesString().includes("#define A "), "defines");
    for (const bad of [() => m.setup({ color: red }), () => m.setup({ metallic: "1" }), () => m.setup(null), () => m.setTexture(0, new of.Texture()), () => m.setTexture(16, new of.Texture()),
                       () => m.setDiffuseTexture(null), () => m.setCustomUniform1f("a b", 1), () => m.setCustomUniformMatrix3f("m", [1, 2]), () => m.setCustomShader(undefined)])
        check(message(bad).startsWith("Invalid arguments for Material."), "invalid material argument " + bad);
    check(message(() => m.end()).includes("needs begin()"), "end without begin");
    if (!programmable) return;
    check(new M().setup({ metallic: 1 }).isPBR() && !new M().setup({ metallic: 1, isPbr: false }).isPBR(), "PBR setup");
    check(new M().setRoughness(0.25).isPBR() && new M().setClearCoatEnabled(true).getSettings().clearCoatEnabled, "PBR setters");
}

function shading() {
    const light = new L().setPosition(0, 0, 1000).setSpecularColor(black).enable();
    const m = matte(new of.Color(200, 100, 50));
    let c = render(m);
    check(rgb(c, 200, 100, 50), "point light " + show(c));
    check(rgb(render(m.clone()), 200, 100, 50), "clone");
    light.setDiffuseColor(new of.Color(127.5, 255, 0));
    check(rgb(render(m), 100, 100, 0), "light color");
    light.setDiffuseColor(new of.Color(510));
    if (programmable) check(rgb(render(m), 255, 200, 100), "bright light");
    light.setDiffuseColor(white).setPosition(0, 0, -1000);
    check(rgb(render(m), 0, 0, 0), "light from behind");

    light.setPosition(0, 0, 0).setDirectional().lookAt(0, 0, -1);
    const front = render(m);
    light.lookAt(0, 0, 1);
    check(rgb(front, 200, 100, 50) && rgb(render(m), 0, 0, 0), "directional light " + show(front) + " " + show(render(m)));
    // The native light does not notice these changes of its transform.
    light.setPointLight().resetTransform();
    const arm = new of.Node(), hand = new of.Node().setParent(arm);
    arm.setPosition(0, 0, 1000);
    light.setParent(hand);
    check(rgb(render(m), 200, 100, 50), "light with parent");
    arm.setPosition(0, 0, -1000);
    check(rgb(render(m), 0, 0, 0), "light with moved ancestor");
    light.clearParent().setPosition(0, 0, 1000);

    light.setPosition(0, 0, 50).setSpotlight(20).lookAt(0, 0, 0);
    check(rgb(render(m), 200, 100, 50, 6), "spotlight");
    light.lookAt(1000, 0, 50);
    check(rgb(render(m), 0, 0, 0), "spotlight aside");
    light.setPointLight();
    check(rgb(render(m), 200, 100, 50, 6), "point light after spotlight");

    check(rgb(render(new M().setup({ diffuse: black, ambient: black, emissive: green })), 0, 255, 0), "emissive");
    light.setAmbientColor(white);
    check(rgb(render(new M().setup({ diffuse: black, ambient: blue })), 0, 0, 255), "ambient");
    light.setAmbientColor(black).disable();
    check(rgb(render(m), 0, 0, 0), "light off");
    light.enable();

    // Changes between begin() and end(), also for nested materials.
    c = render(matte(red), () => 0);
    const outer = matte(red), inner = matte(green);
    const plane = () => of.drawPlane(0, 0, 0, 200, 200);
    check(rgb(render(outer, () => { plane(); outer.setDiffuseColor(blue); of.clear(0); plane(); }), 0, 0, 255), "change while in use");
    outer.setDiffuseColor(red);
    check(rgb(render(outer, () => { inner.begin(); inner.end(); plane(); }), 255, 0, 0), "outer material again");
    check(rgb(render(outer, () => { inner.begin(); outer.setDiffuseColor(blue); plane(); inner.end(); }), 0, 255, 0), "inner material");
    outer.setDiffuseColor(red);
    check(message(() => render(outer, () => { inner.begin(); try { outer.end(); } finally { inner.end(); } })).includes("inner Material"), "wrong order");
    outer.end();
    cam.end();
    fbo.end();
    check(rgb(render(null), 255, 255, 255) || !programmable, "no material");
    light.destroy();
}

function pbr() {
    of.disableArbTex();
    const light = new L().setPosition(0, 0, 1000).enable();
    const base = { roughness: 1, reflectance: 0 };
    const lit = render(new M().setup({ ...base, diffuse: red }));
    check(lit.r > 40 && lit.g < 5 && lit.b < 5, "PBR " + show(lit));
    check(rgb(render(new M().setup({ ...base, diffuse: black, emissive: green })), 0, 255, 0, 60), "PBR emissive");
    light.setPosition(0, 0, 50).setSpotlight(20).lookAt(0, 0, 0);
    const spot = render(new M().setup({ ...base, diffuse: red }));
    check(close(spot.r, lit.r, 5), "PBR spotlight " + show(spot));
    light.lookAt(1000, 0, 50);
    check(render(new M().setup({ ...base, diffuse: red })).r < 5, "PBR spotlight aside");
    light.setPosition(0, 0, 1000).setPointLight();

    // Textures, in every order with other changes.
    const g = texture(green), b = texture(blue);
    for (const kind of [{}, base]) {
        const m = new M().setup({ ambient: black, specular: black, diffuse: white, ...kind });
        const isGreen = c => c.g > 40 && c.r < 5 && c.b < 5, isBlue = c => c.b > 40 && c.r < 5 && c.g < 5;
        m.setDiffuseTexture(g);
        check(m.hasTexture(of.MATERIAL_TEXTURE_DIFFUSE) && isGreen(render(m)), "diffuse texture " + show(render(m)));
        check(isGreen(render(m.clone())), "texture of a clone");
        check(isBlue(render(m, () => { m.setDiffuseTexture(b); of.drawPlane(0, 0, 0, 200, 200); })), "set a texture while in use");
        m.setTexture(of.MATERIAL_TEXTURE_DIFFUSE, texture(green)); // only the material keeps it
        for (let i = 0; i < 10; i++) texture(red);
        check(isGreen(render(m)), "material keeps its texture");
        m.setup({ ...m.getSettings(), diffuse: white });
        check(isGreen(render(m)), "setup keeps textures");
        const source = new of.Fbo();
        source.allocate(8, 8);
        m.setDiffuseTexture(source);
        for (const [size, color, test] of [[8, blue, isBlue], [16, green, isGreen]]) {
            source.allocate(size, size);
            source.begin();
            of.clear(color.r, color.g, color.b, 255);
            source.end();
            check(test(render(m)), "texture of a reallocated Fbo");
        }
        const plain = m.removeTexture(of.MATERIAL_TEXTURE_DIFFUSE).hasTexture(of.MATERIAL_TEXTURE_DIFFUSE);
        const c = render(m);
        check(!plain && c.r > 40 && c.g > 40 && c.b > 40, "removed texture");
        m.setDiffuseTexture(new of.Texture());
        check(rgb(render(m), c.r, c.g, c.b), "ignores a texture without memory");
    }
    const same = texture(white), m = new M().setup(base);
    m.setRoughnessTexture(same).setMetallicTexture(same).setOcclusionTexture(same);
    check(m.hasTexture(of.MATERIAL_TEXTURE_ROUGHNESS) && m.hasTexture(of.MATERIAL_TEXTURE_METALLIC) && render(m), "merged textures");
    m.removeTexture(of.MATERIAL_TEXTURE_METALLIC);
    check(m.hasTexture(of.MATERIAL_TEXTURE_ROUGHNESS) && m.getDefinesString().includes("HAS_TEX_ROUGHNESS ") && !m.getDefinesString().includes("METALLIC"), "split textures");
    const coat = new M().setClearCoatTexture(same);
    check(coat.isPBR() && coat.isClearCoatEnabled() && render(coat).r > 0, "clear coat");
    check(!coat.setup({ diffuse: red }).isPBR() && !coat.isClearCoatEnabled() && render(coat), "back to Phong");
    check(new M().setNormalTexture(texture(new of.Color(128, 128, 255))).setDisplacementTexture(texture(black)).isPBR(), "normal and displacement");

    of.enableArbTex();
    const rectangle = texture(red);
    check(message(() => m.setDiffuseTexture(rectangle)).includes("disableArbTex") && !m.hasTexture(of.MATERIAL_TEXTURE_DIFFUSE), "rectangle texture");
    const file = new of.Image();
    file.allocate(4, 4, of.IMAGE_COLOR);
    file.setColor(green);
    file.update();
    file.save("ofxChoc-material-test.png");
    check(m.loadTexture(of.MATERIAL_TEXTURE_DIFFUSE, "ofxChoc-material-test.png") && m.hasLoadedTexture(of.MATERIAL_TEXTURE_DIFFUSE) && of.getUsingArbTex(), "loadTexture");
    check(m.getLoadedTexture(of.MATERIAL_TEXTURE_DIFFUSE).getWidth() === 4 && m.getLoadedTexture(of.MATERIAL_TEXTURE_NORMAL) === null && render(m).g > 40, "loaded texture");
    check(!m.loadTexture(of.MATERIAL_TEXTURE_DIFFUSE, "missing.png") && m.hasLoadedTexture(of.MATERIAL_TEXTURE_DIFFUSE), "missing texture");
    light.destroy();
}

function shaders() {
    const m = new M().setup({ postFragment: "vec4 postFragment(vec4 c) { return vec4(tint * VALUE, 1.0); }" });
    m.setCustomUniform3f("tint", { x: 1, y: 0.5, z: 0 }).addShaderDefine("VALUE", "1.0");
    check(rgb(render(m), 255, 127, 0), "custom uniform " + show(render(m)));
    m.addShaderDefine("VALUE", "0.5");
    check(rgb(render(m), 127, 64, 0), "changed definition");
    check(rgb(render(m, () => { m.setCustomUniform3f("tint", { x: 0, y: 1, z: 1 }); of.drawPlane(0, 0, 0, 200, 200); }), 0, 127, 127), "uniform while in use");
    const late = new M().setup({ postFragment: "vec4 postFragment(vec4 c) {\n#ifdef HAS_LATE\nreturn texture(late, vec2(0.5));\n#endif\nreturn vec4(1.0); }" });
    check(rgb(render(late), 255, 255, 255), "without texture");
    of.disableArbTex();
    late.setCustomUniformTexture("late", texture(blue));
    check(rgb(render(late), 0, 0, 255), "custom texture");
    check(late.removeCustomUniformTexture("late") && !late.removeCustomUniformTexture("late") && rgb(render(late), 255, 255, 255), "removed custom texture");
    check(message(() => late.setCustomUniformTexture("tex_normal", texture(blue))).includes("setTexture()"), "reserved name");

    const shader = new of.Shader();
    check(message(() => m.setCustomShader(shader)).includes("not loaded"), "shader not loaded");
    const sources = color => ({ shaderSources: {
        [of.GL_VERTEX_SHADER]: "#version 150\nuniform mat4 modelViewProjectionMatrix; in vec4 position; void main() { gl_Position = modelViewProjectionMatrix * position; }",
        [of.GL_FRAGMENT_SHADER]: `#version 150\nout vec4 c; void main() { c = vec4(${color}, 1.0); }` } });
    check(shader.setup(sources("0.0, 1.0, 0.0")), "shader");
    const custom = matte(red).setCustomShader(shader);
    check(rgb(render(custom), 0, 255, 0), "custom shader");
    check(rgb(render(custom.setCustomShader(null)), 255, 0, 0), "no custom shader " + show(render(custom)));
    shader.begin();
    const plain = matte(red).begin().end();
    fbo.begin();
    of.clear(0, 0, 0, 255);
    of.drawRectangle(0, 0, 64, 64);
    fbo.end();
    shader.end();
    check(plain && rgb(fbo.readToPixels().getColor(32, 32), 0, 255, 0), "outer shader again");
}

function setup() {
    fbo = new of.Fbo();
    fbo.allocate({ width: 64, height: 64, useDepth: true });
    of.enableDepthTest();
    of.setPlaneResolution(41, 41); // OpenGL 2.1 calculates light at vertices only
    if (!programmable) of.enableLighting();
    check(of.getLightingEnabled(), "lighting");
    lights();
    settings();
    shading();
    if (programmable) {
        pbr();
        shaders();
    }
    globalThis.kept = new M().begin(); // closed when setup returns
}

function draw() {
    check(message(() => kept.end()).includes("needs begin()"), "open material was closed");
    // A light and a material in use may disappear.
    const m = matte(red).begin();
    m.destroy();
    of.drawBox(10);
    if (of.getFrameNum() < 5) return;
    console.log("MATERIAL PASS");
    of.exit();
}
