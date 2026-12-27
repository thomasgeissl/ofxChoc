// Lights and materials: two moving lights on Phong and PBR materials.
//
// Controls:
//   Mouse drag — orbit
//   1 / 2      — toggle the orange / blue light
//   Space      — pause
//   f          — toggle fullscreen
//
// Run:
//   ./bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ../examples-js/3d/lights.js

const cam = new of.EasyCam();
const warm = new of.Light();
const cold = new of.Light();
const phong = [], pbr = [];
const ground = new of.Material();
let time = 0, paused = false;

function setup() {
    of.setWindowTitle("Lights and materials");
    of.enableDepthTest();
    of.setSphereResolution(48);
    cam.setDistance(800);
    cam.setPosition(250, 380, 650).lookAt(0, -20, 0);

    // Values above 255 make a light brighter than white.
    warm.setDiffuseColor(new of.Color(500, 280, 120)).enable();
    cold.setSpotlight(40, 8).setDiffuseColor(new of.Color(150, 320, 700)).enable();

    for (let i = 0; i < 5; i++) {
        phong.push(new of.Material().setup({
            diffuse: of.Color.fromHsb(i * 45, 160, 220),
            specular: new of.Color(100),
            shininess: 4 * 3 ** i
        }));
        pbr.push(new of.Material().setup({
            diffuse: of.Color.fromHsb(i * 45, 120, 255),
            metallic: 0.3,
            roughness: 0.15 + i * 0.2
        }));
    }
    ground.setup({ diffuse: new of.Color(130) });
}

function update() {
    if (!paused) time += of.getLastFrameTime();
    warm.setPosition(Math.cos(time) * 350, 180, Math.sin(time) * 350);
    cold.setPosition(Math.sin(time * 0.7) * 300, 350, 250).lookAt(0, 0, 0);
}

function draw() {
    of.background(12);
    cam.begin();

    ground.begin();
    of.pushMatrix();
    of.translate(0, -70, 0);
    of.rotateDeg(-90, 1, 0, 0);
    of.drawPlane(0, 0, 0, 1400, 1400);
    of.popMatrix();
    ground.end();

    for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 160;
        phong[i].begin();
        of.drawSphere(x, 0, -90, 60);
        phong[i].end();
        pbr[i].begin();
        of.drawSphere(x, 0, 90, 60);
        pbr[i].end();
    }

    for (const light of [warm, cold]) {
        if (!light.getIsEnabled()) continue;
        // The materials set their own colors, the markers use the current one.
        of.setColor(new of.Color(light.getDiffuseColor()).clamp());
        const p = light.getGlobalPosition();
        of.drawSphere(p.x, p.y, p.z, 8);
    }
    cam.end();

    of.disableDepthTest();
    of.setColor(255);
    of.drawBitmapString("back row: Phong, front row: PBR\n1 / 2: lights   space: pause   f: fullscreen", 20, 30);
    of.enableDepthTest();
}

function keyPressed(key) {
    const char = String.fromCharCode(key);
    if (char === "1") toggle(warm);
    if (char === "2") toggle(cold);
    if (char === "f") of.toggleFullscreen();
    if (key === of.KEY_SPACE) paused = !paused;
}

function toggle(light) {
    if (light.getIsEnabled()) light.disable();
    else light.enable();
}
