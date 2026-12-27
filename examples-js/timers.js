// A traffic light controlled by an async function, and a clock with setInterval().
// Click to ask for green.
const COLORS = { red: [255, 60, 60], yellow: [255, 210, 60], green: [80, 220, 100] };
let on = ["red"], seconds = 0, waiting = false;

async function changeLights() {
    if (waiting) return;
    waiting = true;
    await of.sleep(1000);
    on = ["red", "yellow"];
    await of.sleep(1000);
    on = ["green"];
    await of.sleep(3000);
    on = ["yellow"];
    await of.sleep(1000);
    on = ["red"];
    waiting = false;
}

function setup() {
    of.setWindowTitle("timers");
    setInterval(() => ++seconds, 1000);
}

function mousePressed() {
    changeLights();
}

function draw() {
    of.background(30);
    Object.entries(COLORS).forEach(([name, color], i) => {
        of.setColor(...(on.includes(name) ? color : [60, 60, 60]));
        of.drawCircle(150, 120 + i * 130, 50);
    });
    of.setColor(255);
    of.drawBitmapString(waiting ? "please wait" : "click to ask for green", 20, 30);
    of.drawBitmapString(`${seconds} seconds`, 20, 50);
}
