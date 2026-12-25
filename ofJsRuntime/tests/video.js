// Run with ofJsRuntime -f ofJsRuntime/tests/video.js
// video.mp4 has 64 x 48 pixels and 60 frames. In the first second it is blue with red
// at the top left, in the second one it is green. The test does not open a camera.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const near = (c, r, g, b) => [c.r - r, c.g - g, c.b - b].every(v => Math.abs(v) <= 12);
const V = of.VideoPlayer, G = of.VideoGrabber, FILE = __dirname + "/video.mp4", SELF = __dirname + "/video.js";

const canvas = new of.Fbo();
const drawn = f => {
    canvas.begin();
    of.clear(0, 0, 0, 255);
    of.setColor(255);
    f();
    canvas.end();
    return canvas.readToPixels();
};

function closed(video, name) {
    const empty = label => {
        check(video.getWidth() === 0 && video.getHeight() === 0 && !video.isInitialized() && !video.isFrameNew(), label + " state " + name);
        check(!video.getPixels().isAllocated() && near(video.getPixelColor(0, 0), 0, 0, 0) && !video.getTexture().isAllocated(), label + " pixels " + name);
        check(video.update().draw(0, 0).draw(0, 0, 5, 5).setAnchorPercent(0.5, 0.5).setAnchorPoint(1, 2).resetAnchor() === video, label + " calls " + name);
        check(!video.setUseTexture(false).isUsingTexture() && video.setUseTexture(true).isUsingTexture(), label + " use texture " + name);
    };
    empty("new");
    video.close().close();
    empty("closed");
    const bad = [() => video.draw(), () => video.draw(1), () => video.draw("a", 1), () => video.draw({ x: 1 }), () => video.draw(1, 2, 3), () => video.setPixelFormat(3), () => video.setPixelFormat("nv12"),
                 () => video.setUseTexture(1), () => video.setAnchorPoint(1), () => video.getPixelColor("a", 1), () => video.update(1)];
    for (const f of bad) {
        let error;
        try { f(); } catch (e) { error = e; }
        check(error instanceof TypeError, "accepted " + name + " " + f);
    }
    const texture = video.getTexture();
    video.destroy();
    video.destroy();
    check(message(() => video.update()) === name + " was destroyed" && message(() => texture.isAllocated()) === name + " was destroyed", "destroyed " + name);
}

function player() {
    const v = new V();
    check(v.getPosition() === 0 && v.getCurrentFrame() === 0 && v.getDuration() === 0 && v.getTotalNumFrames() === 0 && v.getSpeed() === 1 && v.getMoviePath() === "" &&
          !v.isLoaded() && !v.isPlaying() && !v.isPaused() && !v.getIsMovieDone() && v.getLoopState() === of.LOOP_NONE, "player defaults");
    check(v.setPixelFormat(of.PIXELS_RGBA) && v.getPixelFormat() === "rgba" && !v.setPixelFormat(of.PIXELS_GRAY) && v.getPixelFormat() === "rgba" && v.setPixelFormat("rgb"), "pixel format");
    check(v.load("no-such-video.mp4") === false && !v.isLoaded() && v.getMoviePath() === "", "missing file");
    check(v.load(FILE) && v.isLoaded() && v.getWidth() === 64 && v.getHeight() === 48 && v.getDuration() === 2 && v.getTotalNumFrames() === 60 && v.getMoviePath() === FILE, "load");
    check(v.getLoopState() === of.LOOP_NORMAL && v.getPosition() === 0 && v.getCurrentFrame() === 0, "before the first frame");
    check(v.getPixels().getWidth() === 64 && near(v.getPixels().getColor(63, 47), 0, 0, 0) && near(v.getPixelColor(1, 1), 0, 0, 0), "black before the first frame");
    check(!v.load(SELF) && !v.isLoaded() && v.getWidth() === 0, "failed load closes the video");
    check(new V(FILE).isLoaded() && !new V("no-such-video.mp4").isLoaded(), "constructor");
    check(v.setLoop(false).getLoopState() === of.LOOP_NONE && v.setLoop().getLoopState() === of.LOOP_NORMAL && v.setLoopState(of.LOOP_PALINDROME).load(FILE) && v.getLoopState() === of.LOOP_PALINDROME, "loop");
    check(v.setSpeed(-0.5).getSpeed() === -0.5 && v.setVolume(0) === v && v.close().getSpeed() === -0.5 && v.load(FILE) && v.getSpeed() === -0.5, "settings are kept");
    for (const f of [() => new V(1), () => v.load(), () => v.load(1), () => v.loadAsync(), () => v.setLoopState(0), () => v.setLoop(1), () => v.setSpeed(NaN), () => v.setPosition(NaN), () => v.setVolume("a"),
                     () => v.setFrame("a"), () => v.pause(1), () => v.setPaused()])
        check(message(f).startsWith("Invalid"), "accepted " + f);
    closed(new V(), "VideoPlayer");
}

function grabber() {
    const g = new G();
    const list = g.listDevices(), again = g.close().listDevices();
    check(list.length === again.length && list.every((d, i) => d.id === i && typeof d.name === "string" && d.name === d.deviceName && Array.isArray(d.formats)), "devices");
    check(g.setPixelFormat("rgb") && g.getPixelFormat() === "rgb" && !g.setPixelFormat("gray") && g.setDeviceID(0).setDesiredFrameRate(30).setVerbose().setVerbose(false) === g, "grabber settings");
    for (const f of [() => new G(1), () => g.setup(0, 10), () => g.setup("a", 1), () => g.setup(10, 10, 1), () => g.setDeviceID(-1), () => g.setDeviceID("a"), () => g.setDesiredFrameRate(0)])
        check(message(f).startsWith("Invalid"), "accepted " + f);
    closed(g, "VideoGrabber");
}

// Playback takes several frames. Each step runs until it returns true.
const v = new V(), steps = [
    () => {
        check(v.setLoop(false).setVolume(0).load(FILE), "load for playback");
        v.setPaused(true);
        return true;
    },
    () => v.isFrameNew(),
    () => {
        check(v.getPixels().getNumChannels() === 3 && near(v.getPixels().getColor(5, 5), 255, 0, 0) && near(v.getPixelColor(40.7, 5), 0, 0, 255) && near(v.getPixelColor(5, 40), 0, 0, 255), "first frame");
        check([[-1, 0], [64, 0], [0, 48]].every(p => near(v.getPixelColor(...p), 0, 0, 0)), "outside");
        const image = drawn(() => v.draw(0, 0));
        check(near(image.getColor(5, 5), 255, 0, 0) && near(image.getColor(40, 40), 0, 0, 255) && near(image.getColor(70, 5), 0, 0, 0), "draw");
        check(near(drawn(() => v.draw(0, 0, 100, 100)).getColor(90, 90), 0, 0, 255) && near(drawn(() => v.draw({ x: 50, y: 50 })).getColor(55, 55), 255, 0, 0) &&
              near(drawn(() => v.draw({ x: 0, y: 0, width: 100, height: 100 })).getColor(45, 45), 255, 0, 0), "draw size");
        check(near(drawn(() => v.setAnchorPercent(0.5, 0.5).draw(50, 50)).getColor(20, 28), 255, 0, 0), "anchor");
        v.resetAnchor();
        check(v.getTexture().getWidth() === 64 && near(drawn(() => v.getTexture().draw(0, 0)).getColor(5, 5), 255, 0, 0), "texture");
        check(near(drawn(() => v.setUseTexture(false).draw(0, 0)).getColor(5, 5), 0, 0, 0), "without texture");
        v.setUseTexture(true).setFrame(45);
        return true;
    },
    () => near(v.getPixelColor(5, 5), 0, 255, 0),
    () => {
        check(Math.abs(v.getCurrentFrame() - 45) <= 1 && Math.abs(v.getPosition() - 0.75) < 0.05 && near(drawn(() => v.draw(0, 0)).getColor(5, 5), 0, 255, 0), "set frame");
        v.nextFrame().nextFrame();
        return true;
    },
    () => v.getCurrentFrame() >= 46,
    () => { v.firstFrame(); return true; },
    () => near(v.getPixelColor(5, 5), 255, 0, 0),
    () => { v.setSpeed(2).play(); return true; },
    () => v.isPlaying(),
    () => v.getIsMovieDone(),
    () => {
        check(near(v.getPixelColor(5, 5), 0, 255, 0) && !v.isPlaying(), "end of movie");
        // A video that loads in the background also has pixels.
        v.setSpeed(1).loadAsync(FILE).play();
        check(v.getMoviePath() === FILE && !near(v.getPixelColor(5, 5), 0, 255, 0), "load in background");
        return true;
    },
    () => v.isFrameNew(),
    () => {
        check(v.isLoaded() && near(v.getPixelColor(5, 5), 255, 0, 0) && near(drawn(() => v.draw(0, 0)).getColor(5, 5), 255, 0, 0), "loaded in background");
        check(v.close().getTexture().isAllocated() === false && near(drawn(() => v.draw(0, 0)).getColor(5, 5), 0, 0, 0), "draw after close");
        // Destroyed while loading, and collected while playing.
        for (let i = 0; i < 5; i++) {
            const other = new V().loadAsync(FILE);
            if (i % 2) other.destroy();
            new V(FILE).setVolume(0).play();
        }
        return true;
    },
];


let step = 0, frames = 0;
function draw() {
    if (!frames++) {
        canvas.allocate(100, 100);
        player();
        grabber();
    }
    v.update();
    if (steps[step]()) step++;
    check(frames < 1500, "step " + step + " takes too long");
    of.background(30);
    of.setColor(255);
    v.draw(20, 20, 320, 240);
    if (step < steps.length) return;
    console.log("VIDEO PASS");
    of.exit();
}
