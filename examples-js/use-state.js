// Click to add circles. Press C to clear them. Save to reload the sketch.
const [points, setPoints] = useState([]);
const [radius, setRadius] = useState(20);

function draw() {
    of.background(30, 30, 30);
    of.setColor(220, 180, 255);
    for (const point of points()) {
        of.drawCircle(point.x, point.y, radius());
    }
    of.setColor(255, 255, 255);
    of.drawCircle(of.getMouseX(), of.getMouseY(), radius());
    of.drawBitmapString("Click to add   C to clear   +/- to resize", 20, 30);
}

function mousePressed(x, y) {
    setPoints(previous => [...previous, { x, y }]);
}

function keyPressed(key) {
    const char = String.fromCharCode(key).toLowerCase();
    if (char === "c") setPoints([]);
    if (char === "+" || char === "=") setRadius(r => r + 2);
    if (char === "-") setRadius(r => Math.max(2, r - 2));
}
