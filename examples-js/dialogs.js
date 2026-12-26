// Native dialogs. The circle keeps moving while they are open.
const image = new of.Image();
let color = new of.Color(255, 120, 60), name = "world";

function setup() {
    of.setWindowTitle("dialogs");
}

async function keyPressed(key) {
    switch (String.fromCharCode(key)) {
        case "o": {
            const file = await of.dialogs.openFile({ title: "Choose an image", filters: ["png", "jpg", "jpeg"] });
            if (file && !image.load(file)) of.dialogs.message(`Cannot load ${file}`, { icon: "error" });
            break;
        }
        case "c":
            // The answer is null if the user cancels.
            color = await of.dialogs.pickColor(color) ?? color;
            break;
        case "n":
            name = await of.dialogs.prompt("What is your name?", name) ?? name;
            break;
        case "s": {
            const file = await of.dialogs.saveFile({ title: "Save the name", defaultPath: "name.txt", filters: ["txt"] });
            if (file) of.bufferToFile(file, name);
            break;
        }
        case "r":
            if (await of.dialogs.confirm("Remove the image?")) image.clear();
            break;
    }
}

function draw() {
    of.background(30);
    of.setColor(255);
    if (image.isAllocated()) image.draw(0, 0);
    of.drawBitmapString(`Hello ${name}`, 20, 30);
    of.drawBitmapString("O open an image   C color   N name   S save the name   R remove the image", 20, 50);
    of.setColor(color);
    of.drawCircle(of.getWidth() / 2 + Math.sin(of.getElapsedTimef()) * 200, of.getHeight() / 2, 50);
}
