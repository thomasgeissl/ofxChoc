// Shared mouse positions over TCP. Run it twice: the first one becomes the server, the others connect to it.
//
//   ./ofJsRuntime -f ../examples-js/chocons/network.js
//
// Requires: chocons/ofxNetworkBindings.dylib next to this script (see examples-js/README.md)

const PORT = 12346;
const { TCPClient, TCPServer } = ofx.network;
const client = new TCPClient();
const server = new TCPServer();
const positions = new Map(); // of the clients, only used by the server
let others = [];

function setup() {
    if (!client.setup("localhost", PORT)) server.setup(PORT);
    of.setWindowTitle(server.isListening() ? "server" : "client");
}

function read(receive, use) {
    for (let text; (text = receive()) !== null;) use(JSON.parse(text));
}

function update() {
    const mine = [of.getMouseX(), of.getMouseY()];
    if (server.isListening()) {
        const clients = server.getClients();
        for (const id of positions.keys()) if (!clients.some(c => c.id === id)) positions.delete(id);
        for (const { id } of clients) read(() => server.receive(id), p => positions.set(id, p));
        others = [...positions.values()];
        for (const { id } of clients)
            server.send(id, JSON.stringify([mine, ...[...positions].filter(p => p[0] !== id).map(p => p[1])]));
    } else if (client.isConnected()) {
        client.send(JSON.stringify(mine));
        read(() => client.receive(), list => { others = list; });
    } else {
        others = [];
    }
}

function draw() {
    of.background(30);
    of.setColor(250, 128, 114);
    for (const [x, y] of others) of.drawCircle(x, y, 20);
    of.setColor(255);
    of.drawCircle(of.getMouseX(), of.getMouseY(), 10);
    of.drawBitmapString(server.isListening() ? "server with " + server.getClients().length + " clients"
        : client.isConnected() ? "connected to the server" : "the server is gone, start this sketch again", 10, 20);
}
