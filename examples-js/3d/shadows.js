// Shadows and cube maps: metal and plastic under a moving spotlight,
// in an environment that comes from a panorama.
//
// Controls:
//   Mouse drag — orbit
//   s          — toggle the shadow
//   t          — next shadow type, from hard to soft
//   e          — toggle the light from the panorama
//   b          — toggle the background
//   Space      — pause
//   f          — toggle fullscreen
//
// Run:
//   ./bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ../examples-js/3d/shadows.js

// Any panorama with a ratio of 2:1 works. Only .hdr and .exr files light materials.
const PANORAMA = __dirname + "/../../../../examples/gl/materialPBRExample/bin/data/modern_buildings_2_1k.hdr";

const cam = new of.EasyCam();
const light = new of.Light();
const shadow = light.getShadow();
const sky = new of.CubeMap();
const materials = [];
const ground = new of.Material();
let time = 0, paused = false, background = true, type = of.SHADOW_TYPE_PCF_HIGH;

function setup() {
    of.setWindowTitle("Shadows and cube maps");
    of.enableDepthTest();
    of.setSphereResolution(64);
    cam.setPosition(0, 260, 620).lookAt(0, 0, 0);

    light.setSpotlight(35, 10).setDiffuseColor(new of.Color(400, 360, 300)).enable();
    // The depth map covers the distances from the near to the far clip.
    // A higher bias removes stripes, and lets light through if it is too high.
    shadow.setEnabled(true).setStrength(0.9).setNearClip(100).setFarClip(1200).setBias(0.002);
    shadow.setShadowType(type).setSampleRadius(3);

    if (!sky.load(PANORAMA, 512)) console.log("No panorama, there is only the spotlight");

    for (let i = 0; i < 6; i++) {
        materials.push(new of.Material().setup({
            diffuse: of.Color.fromHsb(i * 42, i % 2 ? 150 : 60, 255),
            metallic: i % 2 ? 0 : 1,
            roughness: 0.08 + i * 0.1
        }));
    }
    ground.setup({ diffuse: new of.Color(120), roughness: 0.9 });
}

function update() {
    if (!paused) time += of.getLastFrameTime();
    light.setPosition(Math.cos(time * 0.5) * 300, 500, Math.sin(time * 0.5) * 300).lookAt(0, 0, 0);
}

// Everything that casts or receives a shadow.
function scene() {
    ground.begin();
    of.drawBox(0, -110, 0, 700, 20, 700);
    ground.end();
    materials.forEach((material, i) => {
        const angle = i / 6 * Math.PI * 2 + time * 0.2;
        const x = Math.cos(angle) * 180, y = Math.sin(time * 1.5 + i * 2) * 35, z = Math.sin(angle) * 180;
        material.begin();
        if (i % 2) {
            of.pushMatrix();
            of.translate(x, y, z);
            of.rotateDeg(time * 40 + i * 30, 1, 1, 0);
            of.drawBox(80);
            of.popMatrix();
        } else {
            of.drawSphere(x, y, z, 55);
        }
        material.end();
    });
}

function draw() {
    // First the depth map, as seen from the light, then the picture.
    light.renderShadow(scene);

    of.background(15);
    cam.begin();
    scene();
    if (background && sky.hasCubeMap()) sky.draw();
    cam.end();

    of.disableDepthTest();
    of.setColor(255);
    of.drawBitmapStringHighlight(`s: shadow ${shadow.getIsEnabled() ? "on" : "off"}   t: ${shadow.getShadowTypeAsString()}   e: panorama light ${sky.isEnabled() ? "on" : "off"}   b: background   space: pause`, 20, 30);
    of.enableDepthTest();
}

function keyPressed(key) {
    const char = String.fromCharCode(key);
    if (char === "s") shadow.setEnabled(!shadow.getIsEnabled());
    if (char === "t") shadow.setShadowType(type = (type + 1) % 4);
    if (char === "e") sky.setEnabled(!sky.isEnabled());
    if (char === "b") background = !background;
    if (char === "f") of.toggleFullscreen();
    if (key === of.KEY_SPACE) paused = !paused;
}
