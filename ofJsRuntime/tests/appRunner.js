// Run with ofJsRuntime -f ofJsRuntime/tests/appRunner.js
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}

function setup() {
    check(of.isCurrentThreadTheMainThread(), "main thread");
    check(of.getScreenWidth() > 0 && of.getScreenHeight() > 0, "screen");
    check(of.getWindowMode() === of.WINDOW, "window mode");
    check(of.getOrientation() === of.ORIENTATION_DEFAULT, "orientation");
    check(typeof of.doesHWOrientation() === "boolean", "hardware orientation");
    of.setWindowTitle("ofAppRunner binding test");
    of.setWindowShape(640, 480);
    of.setFrameRate(60);
    check(of.getTargetFrameRateEnabled() && of.getTargetFrameRate() === 60, "FPS target");
    check(of.getFixedStepForFps(50) === 20000000, "nanoseconds");
    of.setTimeModeFiltered();
    check(of.getTimeMode() === of.TIME_MODE_FILTERED, "filtered time");
    of.setTimeModeFixedRate();
    check(of.getTimeMode() === of.TIME_MODE_FIXED_RATE, "default fixed step");
    of.setTimeModeFixedRate(of.getFixedStepForFps(50));
    check(Math.abs(of.getLastFrameTime() - 0.02) < 1e-6, "fixed delta");
    of.setTimeModeSystem();
    check(of.getTimeMode() === of.TIME_MODE_SYSTEM, "system time");
    for (const bad of [() => of.getFixedStepForFps(0), () => of.setTimeModeFixedRate(-1),
                       () => of.setOrientation(999), () => of.setWindowShape(0, 0)]) {
        let rejected = false;
        try { bad(); } catch (_) { rejected = true; }
        check(rejected, "invalid argument");
    }
}

function draw() {
    if (of.getFrameNum() < 5) return;
    const size = of.getWindowSize();
    const rect = of.getWindowRect();
    check(size instanceof of.Vec2 && rect instanceof of.Rect, "geometry classes");
    check(rect.width === of.getWindowWidth() && rect.height === of.getWindowHeight(), "rectangle");
    check(size.x === 640 && size.y === 480, "resize");
    check(of.getWidth() > 0 && of.getHeight() > 0, "dimensions");
    check(Number.isFinite(of.getWindowPositionX()) && Number.isFinite(of.getWindowPositionY()), "position");
    check(Number.isFinite(of.getFrameRate()), "FPS");
    console.log("APP RUNNER PASS");
    of.exit();
}
