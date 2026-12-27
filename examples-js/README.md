# examples-js

JavaScript examples for the `ofJsRuntime` app. Each `.js` file can be run directly without compiling.

Open this folder in VS Code for autocompletion — `of.d.ts` and `jsconfig.json` cover the built-in `of.*` API.

## Running an example

From the `ofJsRuntime` directory:

```bash
./bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ../examples-js/<example>.js
```

Add `--watch` to auto-reload the file whenever you save it:

```bash
./bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ../examples-js/<example>.js --watch
```

### Keeping state across saves

See [use-state.js](use-state.js) for a sketch with two independent hooks.

```js
const [points, setPoints] = useState([]);
function mousePressed(x, y) {
    setPoints(previous => [...previous, { x, y }]);
}
function draw() {
    for (const p of points()) of.drawCircle(p.x, p.y, 20);
}
```

Call hooks at the top level, in the same order across saves. Each hook returns
a getter and a synchronous setter. The getter reads the latest value inside
callbacks. Pass a function such as `useState(() => expensiveSetup())` to initialize
a new slot lazily. Use JSON-compatible values. Reordering hooks can mix up slots.

Each reload starts a fresh JavaScript context. Store JSON-compatible data in
`hotState` to keep it through edits, including failed script evaluations.
For example, `const points = (hotState.points ??= []);` initializes an array once.
Recreate native objects such as FBOs in setup. Restarting the process clears the data.

### Several files

```js
import { Particle } from "./particle.js";
```

Paths are relative to the file and start with `./` or `../`. With `--watch`, saving any of the files
reloads the sketch. Callbacks such as `draw()` belong in the main file. See [modules/sketch.js](modules/sketch.js).

### Packages from the web

```js
import Matter from "https://esm.sh/matter-js@0.20.0";
```

The first start downloads the package, later ones work without internet. `--reload` downloads it again.
Packages can access your files and the network like your own code, so import only what you trust, and
include the version. Packages for browsers or Node do not work. See [web-import.js](web-import.js).

### TypeScript and npm packages

```ts
import { createNoise3D } from "simplex-noise"; // from node_modules
import { Walker } from "./walker"; // walker.ts
```

These need [esbuild](https://esbuild.github.io), and everything else works without it. If something is
missing, the log tells what to install. To try the example:

```bash
cd typescript
npm install
ofJsRuntime -f sketch.ts --watch
npm run check # finds type errors, which the runtime ignores
```

See [typescript/sketch.ts](typescript/sketch.ts), and copy its `tsconfig.json` for your own sketches.

## Available callbacks

Define any of these functions in your JS file and they will be called automatically:

| Function | Called when |
|---|---|
| `setup()` | once after the script loads (and again on hot-reload) |
| `draw()` | every frame, for drawing |
| `update()` | every frame, for logic |
| `mousePressed(x, y, button)` | mouse button pressed |
| `mouseReleased(x, y, button)` | mouse button released |
| `mouseMoved(x, y)` | mouse moved |
| `mouseDragged(x, y, button)` | mouse dragged |
| `mouseScrolled(x, y, scrollX, scrollY)` | mouse wheel or trackpad scrolled |
| `mouseEntered(x, y)` | mouse entered the window |
| `mouseExited(x, y)` | mouse left the window |
| `keyPressed(key)` | key pressed, compare with `of.KEY_LEFT` and others |
| `keyReleased(key)` | key released |
| `windowResized(w, h)` | window resized |
| `dragEvent(x, y, files)` | files dropped on the window, `files` holds their paths |
| `gotMessage(message)` | `of.sendMessage(message)` was called |
| `urlResponse(response)` | a request of `of.loadURLAsync()` or `of.saveURLAsync()` has ended |
| `exit()` | the application closes (not on hot-reload) |

Compare special keys with constants, and other keys with their character:

```js
function keyPressed(key) {
    if (key === of.KEY_UP) size += 5;
    if (String.fromCharCode(key) === "f") of.toggleFullscreen();
}
```

## Available bindings (`of.*`)

All bindings live on the global `of` object:

**Graphics**
- `of.background(r, g, b, a=255)`
- `of.setColor(r, g, b, a=255)` or `of.setColor(grey)`
- `of.clear(r, g, b, a=0)`
- `of.fill()` / `of.noFill()`
- `of.setLineWidth(w)`
- `of.drawCircle(x, y, r)`
- `of.drawEllipse(x, y, w, h)`
- `of.drawRectangle(x, y, w, h)`
- `of.drawLine(x1, y1, x2, y2)`
- `of.drawCurve(x0,y0, x1,y1, x2,y2, x3,y3)`
- `of.drawBox(x, y, z, size)` / `of.drawBox(size)`
- `of.drawSphere(x, y, z, r)` / `of.drawSphere(r)`
- `of.drawBitmapString(str, x, y)`
- `of.beginShape()` / `of.vertex(x, y, z=0)` / `of.endShape(close=false)` — draw polylines and filled shapes

**Transforms / GL**
- `of.pushMatrix()` / `of.popMatrix()`
- `of.pushStyle()` / `of.popStyle()`
- `of.translate(x, y, z=0)`
- `of.scale(x, y, z=1)`
- `of.rotateDeg(deg, x=0, y=0, z=1)`
- `of.rotateXDeg(d)` / `of.rotateYDeg(d)` / `of.rotateZDeg(d)`
- `of.enableAlphaBlending()` / `of.disableAlphaBlending()`
- `of.enableDepthTest()` / `of.disableDepthTest()`

**Objects (classes)**
- `new of.Fbo()` — `.allocate(w,h,fmt,samples)`, `.allocate({width,height,colorFormats,useDepth,...})`, `.begin()`, `.end()`, `.draw(x,y,w,h)`, `.getTexture(i)`, `.getDepthTexture()`, `.readToPixels()`
- `new of.Image()` or `new of.Image(path)` — `.load(path)`, `.load(bytes)`, `.loadFromBase64(base64)`, `.save(path)`, `.saveToBytes()`, `.draw(x,y,w,h)`, `.resize(w,h)`, `.crop(x,y,w,h)`, `.getColor(x,y)`, `.isAllocated()`
- `new of.Shader()` — `.load(vert,frag)`, `.setup({shaderSources,intDefines,...})`, `.begin()`, `.end()`, `.setUniform1f(name,v)`, `.setUniform1fv(name,values)`, `.setUniformMatrix4f(name,matrix)`, `.setUniformTexture(name,textureOrImage,location)`, etc.
- `new of.Mesh(mode, vertices)` — `.addVertex(x,y,z)`, `.addTexCoord(u,v)`, `.addIndices([...])`, `.getVertexData()` and `.setVertexData(float32Array)` for large meshes, `.draw()`, `.load(path)`; primitives such as `of.Mesh.sphere(radius)`
- `new of.Pixels()` — `.allocate(w,h,channels)`, `.getData()`, `.setData(data)`, `.getColor(x,y)`, `.resize(w,h)`; see also `image.getPixels()`, `image.setFromPixels(pixels)`, `fbo.readToPixels()`
- `new of.Texture()` — `.loadData(pixels)`, `.loadData(typedArray,w,h)`, `.allocate(w,h,format)`, `.draw(x,y,w,h)`, `.readToPixels()`, `.setTextureWrap(h,v)`, `.setAlphaMask(texture)`; see also `getTexture()` of images, FBOs and videos
- `new of.VideoPlayer()` or `new of.VideoPlayer(path)` — `.load(path)`, `.loadAsync(path)`, `.play()`, `.stop()`, `.setPaused(bool)`, `.update()`, `.isFrameNew()`, `.draw(x,y,w,h)`, `.setSpeed(s)`, `.setVolume(v)`, `.setLoopState(of.LOOP_NORMAL)`, `.setPosition(pct)`, `.setFrame(n)`, `.nextFrame()`, `.getIsMovieDone()`, `.getPixels()`, `.getPixelColor(x,y)`
- `new of.VideoGrabber()` — `.listDevices()`, `.setDeviceID(id)`, `.setDesiredFrameRate(fps)`, `.setup(w,h)`, `.update()`, `.isFrameNew()`, `.draw(x,y,w,h)`, `.getPixels()`, `.getPixelColor(x,y)`, `.close()`
- `new of.SoundPlayer()` — `.load(path, stream=false)`, `.unload()`, `.play()`, `.stop()`, `.setPaused(bool)`, `.setVolume(v)`, `.setPan(p)`, `.setSpeed(s)`, `.setLoop(bool)`, `.setMultiPlay(bool)`, `.isLoaded()`, `.isPlaying()`, `.getPosition()`, `.setPosition(pct)`, `.getPositionMS()`, `.setPositionMS(ms)`, `.getDuration()`
- `new of.SoundStream()` — `.getDeviceList()`, `.setup({sampleRate, bufferSize, numInputChannels, numOutputChannels, inDevice, outDevice})`, `.setupInput(sr, bufSize, numCh)`, `.setupOutput(sr, bufSize, numCh)`, `.start()`, `.stop()`, `.close()`, `.getInputSamples()`, `.getInputRMS()`, `.pushOutputSamples(arr)`, `.getLastOutputSamples()`, `.getLastOutputRMS()`, `.getBufferSize()`, `.getSampleRate()`, `.getNumInputChannels()`, `.getNumOutputChannels()`
- `new of.Font()` — `.load(path,size)`, `.load({fontName,fontSize,ranges,contours,...})`, `.drawString(str,x,y)`, `.drawStringAsShapes(str,x,y)`, `.getStringBoundingBox(str,x,y)`, `.stringWidth(str)`, `.getStringAsPoints(str)`, `.getStringTexture(str)`
- `new of.Node()` — `.setPosition(x,y,z)`, `.rotateDeg(deg,x,y,z)`, `.setParent(node)`, `.lookAt(pointOrNode)`, `.getGlobalPosition()`, `.transformGL()`, `.restoreTransformGL()`, `.draw()`
- `new of.Camera()` — everything from `of.Node`, plus `.begin()`, `.end()`, `.setFov(deg)`, `.enableOrtho()`, `.worldToScreen(point)`, `.screenToWorld(point)`, `.drawFrustum()`
- `new of.EasyCam()` — everything from `of.Camera`, plus `.setDistance(d)`, `.setTarget(pointOrNode)`, `.enableInertia()`, `.setControlArea(rect)`, `.addInteraction(type,button,key)`, `.disableMouseInput()`
- `new of.Light()` — everything from `of.Node`, plus `.enable()`, `.disable()`, `.setDirectional()`, `.setSpotlight(degrees, exponent)`, `.setPointLight()`, `.setDiffuseColor(color)`, `.setAttenuation(constant, linear, quadratic)`, `.getShadow()`, `.renderShadow(draw)`
- `light.getShadow()` — `.setEnabled(bool)`, `.setStrength(s)`, `.setNearClip(d)`, `.setFarClip(d)`, `.setBias(b)`, `.setShadowType(of.SHADOW_TYPE_PCF_HIGH)`, `.setSampleRadius(r)`, `.setDirectionalBounds(w, h)`, `.drawFrustum()`; for all lights: `of.Shadow.enableAllShadows()`, `of.Shadow.setAllShadowTypes(type)`; see [shadows.js](3d/shadows.js)
- `new of.CubeMap()` — `.load(path, resolution)`, `.load({ filePath, resolution, useCache, ... })`, `.draw()`, `.setEnabled(bool)`, `.setExposure(0..1)`, `.hasCubeMap()`; lights and reflects in all PBR materials
- `new of.Material()` — `.setup({ diffuse, metallic, roughness, ... })`, `.begin()`, `.end()`, `.setDiffuseColor(color)`, `.setShininess(n)`, `.setDiffuseTexture(texture)`, `.setNormalTexture(texture)`, `.loadTexture(of.MATERIAL_TEXTURE_DIFFUSE, path)`, `.setCustomUniform1f(name, value)`; see [lights.js](3d/lights.js)
- `new of.Serial()` — `.getDeviceList()`, `.setup(device, baud=9600)`, `.isInitialized()`, `.available()`, `.readLine()`, `.readString(max=256)`, `.readBytes(max)`, `.readByte()`, `.writeString(text)`, `.writeBytes(data)`, `.writeByte(byte)`, `.flush()`, `.drain()`, `.close()`
- `new of.File(path, mode=of.File.ReadOnly)` — `.readString()`, `.readLine()`, `.readToBuffer()`, `.writeFromBuffer(textOrBytes)`, `.close()`, `.exists()`, `.getSize()`, `.copyTo(path)`, `.moveTo(path)`, `.remove()`; other modes are `WriteOnly`, `ReadWrite`, `Append` and `Reference`
- `new of.Directory(path)` — `.allowExt(ext)`, `.listDir()`, `.sort()`, `.size()`, `.getName(i)`, `.getPath(i)`, `.getFile(i)`, `for (const file of directory)`, `.create()`, `.remove(recursive)`
- `new of.Parameter(name, value, min, max)` — `.get()`, `.set(value)`, `.getMin()`, `.getMax()`, `.addListener(value => ...)`, `.reInit()`; numbers work directly as in `radius * 2`; `of.Parameter.int(...)` for whole numbers, `new of.Parameter(name)` with `.trigger()` for buttons
- `new of.ParameterGroup(name, ...parameters)` — `.add(...)`, `.get(nameOrIndex)`, `.remove(nameOrIndex)`, `.addListener(parameter => ...)`, `for (const parameter of group)`; `of.serialize(group)` and `of.deserialize(json, group)` save and load all values; see [parameters.js](parameters.js)
- `new ofx.Panel(nameOrGroup, filename, x, y)` — a panel with sliders, buttons and color pickers for parameters, from ofxGui; `.draw()`, `.add(...)`, `.addLabel(...)`, `.getControl(nameOrIndex)`, `.saveToFile(path)`, `.loadFromFile(path)`; `ofx.guiSetFillColor(...)`, `ofx.guiEnableHiResDisplay()` and others before creating it; see [gui.js](gui.js)
- `new of.Xml()` — `.load(path)`, `.parse(text)`, `.save(path)`, `.toString()`, `.getChild(name)`, `.getChildren(name)`, `.appendChild(name)`, `.removeChild(nameOrNode)`, `.find(xpath)`, `.findFirst(xpath)`, `.getValue()`, `.getIntValue()`, `.set(value)`, `.getAttribute(name)`, `.setAttribute(name, value)`; missing nodes are null; `of.serialize(xml, group)` and `of.deserialize(xml, group)` for parameters; see [xml.js](xml.js)

**Files**
- `of.stringFromFile(path)`, `of.bufferFromFile(path)` — text or bytes, or null
- `of.bufferToFile(path, textOrBytes)`
- `of.toDataPath(path, absolute=false)`
- `of.FilePath.join(a, b)`, `.getFileName(path)`, `.getBaseName(path)`, `.getFileExt(path)`, `.getAbsolutePath(path)`, ...
- see [files.js](files.js)

**HTTP requests**
- `of.loadURLAsync(url, response => ...)`, `of.saveURLAsync(url, path, response => ...)` — in the background
- `of.loadURL(url)`, `of.saveURLTo(url, path)` — stop the sketch until the response arrives
- instead of the URL also `{ url, method: "POST", body, contentType, headers, timeoutSeconds, progress }`
- or wait for the response in `async` functions: `const response = await of.loadURLAsync(url)`
- `response.ok`, `.status`, `.error`, `.data` (bytes), `.text()`, `.json()`
- `of.removeURLRequest(request)`, `of.removeAllURLRequests()`
- see [url-loader.js](url-loader.js)

**Pure JS math helpers**
- `new of.Vec2(x,y)` / `new of.Vec3(x,y,z)` — `.add(v)`, `.sub(v)`, `.mul(s)`, `.div(s)`, `.dot(v)`, `.length()`, `.normalize()`, `.distance(v)`, `.lerp(v,t)`, `.getLimited(max)`, `.getScaled(length)`, `.getRotated(...)`, `.angle(v)`, `.set(x,y)`
- `new of.Color(r,g,b,a)` — `.lerp()`
- `new of.Rect(x,y,w,h)` — `.inside(x,y)`, `.intersects(rect)`, `.getCenter()`, `.getIntersection(rect)`, `.getUnion(rect)`, `.growToInclude(p)`, `.scaleTo(rect, of.SCALEMODE_FIT)`, `.alignTo(rect, of.ALIGN_HORZ_LEFT, of.ALIGN_VERT_TOP)`, `.map(p)`

**Input**
- `of.getMouseX()`, `of.getMouseY()`
- `of.getPreviousMouseX()`, `of.getPreviousMouseY()`
- `of.getKeyPressed(key)`, or without a key for any key; `of.KEY_SHIFT`, `of.KEY_UP`, `of.KEY_F1`, ...
- `of.getMousePressed(button)`, or without a button for any button; `of.MOUSE_BUTTON_LEFT`, ...
- `of.sendMessage(text)`

**Application**
- `of.getWidth()`, `of.getHeight()`
- `of.setFrameRate(fps)`
- `of.setWindowTitle(title)`
- `of.setWindowShape(w, h)`
- `of.toggleFullscreen()`

**Time / Utils**
- `of.getElapsedTimef()`, `of.getElapsedTimeMillis()`, `of.getElapsedTimeMicros()`
- `of.getFrameRate()`, `of.getFrameNum()`
- `setTimeout(f, ms)`, `setInterval(f, ms)`, `clearTimeout(id)`, `clearInterval(id)`
- `await of.sleep(ms)` — wait in an `async` function without stopping the sketch; see [timers.js](timers.js)
- `of.getHours()`, `of.getMinutes()`, `of.getSeconds()`
- `of.map(v, i0, i1, o0, o1, clamp=false)` — linear remap
- `of.clamp(v, min, max)`, `of.lerp(a, b, t)`, `of.norm(v, min, max)`

**Dialogs**, see [dialogs.js](dialogs.js)
- `await of.dialogs.openFile({ title, defaultPath, filters: ["png", "jpg"] })` — a path, or `null` if the user cancels
- `await of.dialogs.openFiles(options)`, `saveFile(options)`, `openFolder(options)`
- `await of.dialogs.pickColor(color)` — an `of.Color` or `null`
- `await of.dialogs.prompt(message, defaultText)` — a text or `null`
- `await of.dialogs.confirm(message)` — `true` or `false`
- `await of.dialogs.message(message, { title, icon: "warning" })`

**Logging**
- `console.log(...)`, `console.warn(...)`, `console.error(...)`

**Globals injected by the runtime**
- `__dirname` — absolute path of the directory containing the currently running script

## Hot-reload tips

When using `--watch`, top-level `let`/`const` declarations will throw a redeclaration error on reload. Use `var` instead, or use the `||` guard pattern to preserve state across reloads:

```javascript
var stored = stored || [];   // keeps existing value on reload
var radius = radius || 20;   // only initializes on first load
```

## Chocons (dynamic addon bindings)

Chocons are shared libraries (`.dylib` on macOS, `.so` on Linux) that extend the JS runtime with extra APIs — typically wrapping an oF addon such as ofxOsc. They are loaded at runtime; you do not need to recompile `ofJsRuntime` to use them.

### `ofx.*` vs `of.*`

- Built-in bindings live on **`of.*`** (registered when the runtime starts).
- Chocon bindings live on **`ofx.*`** (e.g. `ofx.osc.Sender`). Each chocon chooses its own namespace under `ofx`.

### Where chocons are loaded from

When you run `-f path/to/script.js`, the runtime searches in order:

1. **`<scriptDir>/chocons/`** — next to your script (highest priority)
2. **`chocons/`** in each folder above, the nearest first. For example, `my-sketches/chocons/` is for all sketches in `my-sketches/`. Skipped are the root of the disk, and on macOS and Linux folders that all users can change, such as `/tmp`.
3. **`data/chocons/`** — next to the app
4. **`Contents/Resources/data/chocons/`** — inside the app, only on macOS. Releases contain the chocons there.

Only `.dylib` / `.so` files are loaded. If the same library name appears in several folders, only the first one that loads is used. If libraries with different names define the same thing, for example `ofx.osc`, the one from the higher folder in this list wins.

For the OSC examples in `examples-js/chocons/`, the built library belongs at:

```
examples-js/chocons/chocons/ofxOscBindings.dylib
```

(on Linux: `ofxOscBindings.so`)

### Building a chocon

```bash
cd addons/ofxChoc/chocons/ofxOsc
make
```

This produces `ofxOscBindings.dylib` in that directory. Copy it into your script's `chocons/` folder (see path above for the bundled examples). `ofxNetwork` works the same way. `ofxMidi` also needs the addon, which is not part of openFrameworks:

```bash
git clone https://github.com/danomatika/ofxMidi addons/ofxMidi
```

To author a new chocon, see `addons/ofxChoc/chocons/` — each chocon is a thin Makefile plus a binding `.cpp` that includes `chocon.h`, contains `OFXCHOC_CHOCON` once and exports these functions:

| Function | Called |
|---|---|
| `ofxChoc_registerChocon(ctx)` | at the start and after each reload, to add functions and classes |
| `ofxChoc_clearChocon()` | before a reload, to destroy all objects (optional) |
| `ofxChoc_releaseObject(kind, id)` | when JavaScript drops the last reference to a token (optional) |

`choconStore.h` contains a store for the C++ objects of a class. A class gets a token with `_ofxChoc_own("osc.receiver", id)` and keeps it in a private field. The kind needs a dot, and all chocons are called, so compare it. Chocons can only use the openFrameworks functions that `ofJsRuntime` contains. Rebuild them for each version of openFrameworks, and restart `ofJsRuntime` after building.

### If a chocon is missing or fails to load

The runtime keeps running — a missing chocon is not fatal.

| Situation | What happens |
|---|---|
| `chocons/` folder missing | Skipped silently |
| Library is broken, was built for another version, or needs a function that the runtime does not have | Error logged (`Cannot load chocon …`), file skipped |
| Error while adding its functions | Error logged (`Cannot register chocon …`), its functions may be incomplete |
| Loads successfully | Notice logged: `loaded chocon: ofxOscBindings.dylib` |

If the chocon never loaded but your script uses `ofx.*`, evaluation fails with a JS error such as `ReferenceError: ofx is not defined`. Code at the top level of the script (outside `setup()`) fails as soon as the file is loaded.

### OSC chocon API (`ofx.osc`)

**Receiver**

```javascript
const receiver = new ofx.osc.Receiver();
receiver.setup(port);                 // or (host, port), or { port, host, reuse }; false if it fails
receiver.hasWaitingMessages();
const m = receiver.getNextMessage();  // { address, args, remoteHost, remotePort } or null
receiver.stop();                      // start() listens again
```

By default, several programs can listen to the same port. With `reuse: false`, `setup()` fails if the port is in use. On Windows, it only notices programs that listen with the same `host`.

**Sender**

```javascript
const sender = new ofx.osc.Sender();
sender.setup(host, port);                 // or { host, port, broadcast, silent }; false if it fails
sender.send(address, ...args);            // numbers, strings, booleans, null and blobs
sender.sendBlobFromFile(address, path);   // returns bytes sent, or 0
sender.sendBlob(address, base64);         // returns bytes sent, or 0
```

Whole numbers are sent as int, or int64 if they are too large, and others as float. JavaScript cannot tell `1`
from `1.0`, so use `ofx.osc.float(value)` for values such as a volume, where 0 and 1 are floats too.
`ofx.osc.double(value)` keeps all digits, but not every program supports it. Other values, such as arrays, throw.

On Windows, ofxOsc of openFrameworks 0.12.2 cannot handle int64 and time values. Sending whole numbers above 32 bits
throws there, and received ones are `null`, as are times.

A message can have at most 65507 bytes, larger ones throw. UDP does not tell whether a message arrived.
Objects close their connection when the last reference is gone, or at once with `destroy()`.

**Received values** — times are milliseconds since 1970 (0 means immediately), colors are `{ r, g, b, a }`, MIDI
messages are arrays of four bytes and impulses are `null`. Integers above 2^53 are rounded. ofxOsc drops received
null values and logs an error, so the following values move forward.

**Blob arguments on receive** — blob args arrive as objects:

```javascript
{ type: "blob", size: 1234, base64: "..." }
```

Use `ofx.osc.isBlob(arg)` to test. To load a received image:

```javascript
receivedImage.loadFromBase64(m.args[0].base64);
```

Blobs are base64-encoded for JavaScript. Keep images small, or split them into several messages.

### Network chocon API (`ofx.network`)

**TCP**

```javascript
const server = new ofx.network.TCPServer();
server.setup(port);                        // or { port, delimiter }; false if it fails
for (const { id } of server.getClients()) {
    let text;
    while ((text = server.receive(id)) !== null) server.send(id, "got " + text);
}
server.sendToAll("hello");

const client = new ofx.network.TCPClient();
client.setup(host, port);                  // or { host, port, delimiter, timeout }; false if it fails
if (client.isConnected()) client.send("hello");
const answer = client.receive();           // null if no complete message has arrived
```

TCP has no messages, only bytes. `send()` adds a delimiter after the text, `[/TCP]` and a zero byte as in ofxNetwork, and
`receive()` waits for it. For programs with another protocol, use `sendRaw()`, which adds nothing. For example, lines of text
need `delimiter: "\n"` to receive and `sendRaw(id, text + "\n")` to send. `sendRaw()` also takes bytes, and
`receiveBytes()` returns everything that arrived as `Uint8Array`. Text cannot contain zero characters, so use bytes for them.

`client.setup()` stops the sketch until the server answers, for up to `timeout` seconds (5 by default). Do not call it in
each frame. Sending never waits: what the system does not take at once follows before the next `update()`. `close()` drops
what is still waiting, see `getPendingBytes()`.

A server accepts connections from the whole network, without encryption or a password. Check what you receive.

**UDP**

```javascript
const sender = new ofx.network.UDP(host, port);
sender.send("hello");                      // text or bytes, at most 65507
const receiver = new ofx.network.UDP(port);
const m = receiver.getNextMessage();       // { text, bytes, remoteHost, remotePort } or null
```

`new ofx.network.UDP({ host, port, receivePort, multicast, broadcast, reuse, ttl })` has all settings. A socket that sends also
receives the answers. To receive a multicast group, pass its address as `multicast`, and to send to one, as `host`.

### MIDI chocon API (`ofx.midi`)

```javascript
const input = new ofx.midi.In();
input.getPortList();                       // names of the devices
input.openPort("nanoKONTROL");             // index, name or a part of the name; false if it does not exist
while (input.hasWaitingMessages()) {
    const m = input.getNextMessage();      // { status, channel, pitch, velocity, control, value, bytes, deltatime, … }
    if (m.status === ofx.midi.CONTROL_CHANGE) console.log(m.control, m.value);
}

const output = new ofx.midi.Out();
output.openVirtualPort("my sketch");       // other programs see this port, not on Windows
output.sendNoteOn(1, 60, 100);             // channel 1 to 16, pitch, velocity
output.sendNoteOff(1, 60);
```

There are also `sendControlChange()`, `sendProgramChange()`, `sendPitchBend()`, `sendAftertouch()`, `sendPolyAftertouch()`
and `sendBytes()` for other messages. Wrong values throw. SysEx, timing and active sensing messages are ignored, unless
you call `input.ignoreTypes(false, false, false)`. Many devices send `NOTE_ON` with velocity 0 instead of `NOTE_OFF`.

ofxMidi does not notice when a device is unplugged: `isOpen()` stays true, so open the port again. A reload closes the ports
without ending notes that still play.

### Testing the chocons

Run these with the path of `ofJsRuntime` and of the library, and look for `PASS`:

```bash
python3 ofJsRuntime/tests/chocons.py /path/to/ofJsRuntime /path/to/ofxOscBindings.dylib
python3 ofJsRuntime/tests/network.py /path/to/ofJsRuntime /path/to/ofxNetworkBindings.dylib
python3 ofJsRuntime/tests/midi.py /path/to/ofJsRuntime /path/to/ofxMidiBindings.dylib
```

### Running the OSC examples

1. Build the chocon (see above) and copy it to `examples-js/chocons/chocons/`.
2. Run receiver and sender in two terminals:

```bash
# terminal 1 — from ofJsRuntime/
./bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ../examples-js/chocons/oscReceiver.js

# terminal 2
./bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ../examples-js/chocons/oscSender.js
```

Press **I** in the sender to transmit the logo as an OSC blob on `/image`. Mouse movement and button events are sent continuously / on click.

## Examples

| File | Description |
|---|---|
| `follow-mouse.js` | Circle follows the mouse; click to store circles |
| `shader.js` | Full-screen plasma shader with mouse/keyboard controls |
| `fbo-trails.js` | Port of fboTrailsExample — two FBOs (8-bit & float) with motion trails |
| `video/player.js` | Port of videoPlayerExample — playback controls, speed, pixel-circle viz |
| `video/grabber.js` | Port of videoGrabberExample — live webcam + colour-inverted copy |
| `video/ascii.js` | Port of asciiVideoExample — webcam rendered as ASCII characters |
| `video/slitscan.js` | Port of slitscanRadialClockExample — slitscan clock with radial display |
| `sound/player.js` | Port of soundPlayerExample — three sound files; click to play, mouse Y/X for speed/pan, drag middle column for beat speed |
| `sound/bouncing.js` | Port of soundPlayerFFTExample — ball bounces off walls triggering sounds; drag mouse to fling; velocity history graph |
| `sound/audio-input.js` | Port of audioInputExample — mic capture; left/right waveforms + volume circle + history graph |
| `sound/audio-output.js` | Port of audioOutputExample — sine/noise synthesis; mouse Y=freq, X=pan; click for noise |
| `sound/sound-buffer.js` | Port of soundBufferExample — 3 detuned sines × 3 LFOs; waveform width tracks RMS |
| `3d/easy-cam.js` | Port of easyCamExample — six coloured shapes on the three world axes; drag/scroll to orbit |
| `3d/box-cloud.js` | Port of ofBoxExample — 100 boxes drifting on noise-driven trajectories with coloured wireframe halos |
| `3d/ribbon.js` | Port of cameraRibbonExample — mouse trail becomes a tapered 3D ribbon; Space to orbit the sculpture |
| `3d/primitives.js` | Port of 3DPrimitivesExample — sphere, box, and mesh-built torus/cylinder/cone/plane; auto-spin + wireframe toggle |
| `3d/advanced3d.js` | Port of advanced3dExample — 100-particle swarm with Simple Harmonic Motion; springs to origin + light attractor |
| `3d/lights.js` | Two moving lights on Phong and PBR materials; `1`, `2` toggle the lights |
| `3d/shadows.js` | Spotlight with shadows, and a panorama that lights and reflects in metal; `s`, `t`, `e`, `b` change the settings |
| `modules/sketch.js` | Particles in three files with `import` |
| `typescript/sketch.ts` | Flow field in TypeScript with the npm package simplex-noise; needs `npm install` |
| `web-import.js` | Falling shapes with the physics package matter-js from the web; click to add shapes |
| `chocons/oscSender.js` | Port of oscSenderExample — sends mouse position, button events, and image blobs to localhost:12345 (requires chocon; see **Chocons** above) |
| `chocons/oscReceiver.js` | Port of oscReceiveExample — listens on port 12345, displays remote mouse and received image blobs |
| `chocons/network.js` | Shared mouse positions over TCP; run it twice (requires the ofxNetwork chocon) |
| `chocons/midi.js` | Shows received MIDI messages, and plays notes with the mouse (requires the ofxMidi chocon) |
