// Port of imageLoaderWebExample: images from the web, loaded in the background.
// Press space to load them again, and s to save the first one to the data folder.
const URLS = ["https://openframeworks.cc/about/0.jpg", "https://openframeworks.cc/about/1.jpg", "https://openframeworks.cc/about/2.jpg"];
let slots, message = "";

function load() {
    of.removeAllURLRequests();
    slots = URLS.map(url => ({ url, progress: 0, text: "loading" }));
    for (const slot of slots) {
        const request = { url: slot.url, progress: p => { slot.progress = p; } };
        of.loadURLAsync(request, response => {
            const image = new of.Image();
            if (!response.ok) slot.text = response.error;
            else if (image.load(response.data)) slot.image = image;
            else slot.text = "not an image";
        });
    }
}

function setup() {
    of.setWindowTitle("url loader");
    load();
}

async function keyPressed(key) {
    const name = String.fromCharCode(key);
    if (name === " ") load();
    if (name === "s") {
        message = "saving";
        const response = await of.saveURLAsync(URLS[0], "from-the-web.jpg");
        message = response.ok ? "saved from-the-web.jpg" : response.error;
    }
}

function draw() {
    of.background(30);
    const size = of.getWidth() / slots.length;
    slots.forEach((slot, i) => {
        const x = i * size + 10, width = size - 20;
        of.setColor(255);
        if (slot.image) {
            slot.image.draw(x, 60, width, width * slot.image.getHeight() / slot.image.getWidth());
            return;
        }
        of.drawBitmapString(slot.text, x, 80);
        of.setColor(60);
        of.drawRectangle(x, 100, width, 6);
        of.setColor(100, 200, 255);
        of.drawRectangle(x, 100, width * slot.progress, 6);
    });
    of.setColor(255);
    // Turns smoothly, because the requests do not stop the sketch.
    of.drawCircle(20 + 10 * Math.cos(of.getElapsedTimef() * 4), 25 + 10 * Math.sin(of.getElapsedTimef() * 4), 4);
    of.drawBitmapString(`space: load again   s: save   ${message}`, 50, 30);
}
