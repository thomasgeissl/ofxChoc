# Generating QuickJS bindings

Run from the ofxChoc root inside an openFrameworks checkout. The generator
requires Python 3.9+ and Clang. It uses the compile flags for ofJsRuntime
from a CMake compilation database. The generated headers and declarations
are checked in so normal builds do not run the generator.

For an existing Ninja build that includes ofJsRuntime, configure it with
`-DCMAKE_EXPORT_COMPILE_COMMANDS=ON` and pass its directory to `--build`.
To create a local build from scratch on macOS with the OF libraries installed:

```sh
mkdir -p build/bindings-project
cat > build/bindings-project/CMakeLists.txt <<'CMAKE'
cmake_minimum_required(VERSION 3.22)
project(jsBindings LANGUAGES C CXX)
include("${OF_ROOT}/libs/openFrameworksCompiled/project/CMake/openFrameworks.cmake")
of_add_app(ofJsRuntime PROJECT_DIR "${OF_ROOT}/addons/ofxChoc/ofJsRuntime")
CMAKE
cmake -S build/bindings-project -B build -G Ninja -DOF_ROOT="$(cd ../.. && pwd)" \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
python3 tools/bindings/generate.py --coverage
python3 tools/bindings/generate.py --json build/bindings.json
python3 tools/bindings/generate.py --check
cmake --build build --target ofJsRuntime
ofJsRuntime/bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ofJsRuntime/tests/math.js
```

Look for `MATH PASS` in the console, then close the window. Repeat with
`ofJsRuntime/tests/graphics.js` and look for `GRAPHICS PASS`. The separate
`ofJsRuntime/tests/hot_reload.py` test checks registration across saves.

## Selecting a module

By default all modules are generated. Pass `--module math`, `--module graphics`, `--module graphics3d`, `--module utils`, `--module appRunner`, `--module color`, `--module polyline`, `--module mesh`, `--module path`, `--module pixels`, `--module image`, `--module texture`, `--module textureSettings`, `--module fbo`, `--module shader`, `--module font`, `--module unicode`, `--module alphabet`, `--module node`, `--module camera`, `--module easyCam`, `--module videoPlayer`, `--module videoGrabber`, `--module soundPlayer`, `--module soundStream`, `--module serial`, `--module vec2`, `--module vec3`, `--module rect`, `--module events`, `--module lighting`, `--module light`, `--module shadow`, `--module material`, `--module cubeMap`, `--module files`, `--module filePath`, `--module file`, `--module directory`, `--module parameter`, `--module parameterGroup`, `--module baseGui`, `--module guiGroup`, `--module panel`, `--module gui`, `--module xmlAttribute`, `--module xml` or `--module urlLoader`
to select one. Use `--coverage` for a read-only list of signatures and exclusion
reasons, `--json PATH` to export the parsed model, and `--check` to detect stale
generated files without rewriting them.

`parser.py` extracts declarations and enums. Files under `modules/` choose
overloads and define JavaScript compatibility behavior. `converters.py` maps
each parameter to JS validation, flattened bridge arguments and a native
expression. The emitters write C++ with QuickJS dispatch and TypeScript
declarations. To add a header, define its policy and register it in
`generate.py`, add matching declaration markers, and wire its generated
registration function into `bindings.h`.

### Direct functions

Most functions check their arguments in JavaScript and pass them through CHOC, which costs up to 1 µs
per call. Modules that define `DIRECT`, such as `math`, `graphics` and `appRunner`, get C++ functions that
QuickJS calls directly instead. `directCalls.h` contains `Arguments`, whose `read()` functions check and
convert one argument. The functions try the overloads in the same order as before, and throw the same errors.

A method stays in JavaScript if it returns an object, or has arrays or matrices as parameters. The same
goes for JavaScript from `prepare()`, unless `DIRECT` contains the method with C++ lines that do the same.

The object modules `mesh`, `pixels`, `polyline`, `node`, `camera` and `easyCam` also define `DIRECT`. There the JavaScript class extends a native
base class, whose instances hold the native object, and methods are C++ functions on the prototype.
Subclasses such as `of.Camera` share the native object of `of.Node`, so they need no native base class.
`STORED` names the C++ class in the store, and calls on other nodes throw.
These functions can return points, colors, rectangles, quaternions, matrices and arrays of points and colors. `require()` in the module contains the C++ versions of
the checks in `check()`. Generated functions look the native object up after reading the arguments,
because getters can destroy it. Constructors, static functions and methods with other objects, strings or
replaced C++ bodies still use JavaScript and CHOC.

## Math

The AST model deduplicates declarations and definitions by name and signature.
It generates native calls, QuickJS dispatch and the marked portion of
`examples-js/of.d.ts`. After editing other parts of that file, run the generator too, because it copies
the file to `ofJsRuntime/src/typeDefinitions.h` for `ofJsRuntime --init`. C++ supplies defaults for omitted trailing arguments.
The generator retains `of.norm` as an alias of `of.normalize`.

Coverage counts supported signatures, not all possible template instantiations.
Numeric templates use float. Mixed-type min/max and deprecated seed overloads
are excluded. Noise accepts one to four coordinates or an object with x, y,
optional z and optional w. Curve and intersection adapters use 2D points.
Intersection returns an of.Vec2 or null. Seeds are unsigned 32-bit integers.
The nextPow2 adapter accepts integers from zero through 2^30 to avoid signed overflow.

## Graphics

Use `of.drawCircle(new of.Vec2(40, 50), 12)` or scalar coordinates. Colors
use 0–255 components for objects, including when converted to native float
colors. Scalar float color functions accept normalized channels. Enum names
drop the OF_ prefix, for example `of.enableBlendMode(of.BLENDMODE_ADD)`.
Matrices use 16 column-major numbers. Vertex arrays must contain points of
one dimension. `of.clear(r, g, b)` retains the runtime's zero alpha default.

The generator skips deprecated APIs, redundant overloads, raw pointers,
the native style object, window orientation conversion and color formats
that would be ambiguous in JavaScript. Use pushStyle/popStyle for scoped
changes.

## 3D graphics

The `graphics3d` module reads the free functions in `of3dGraphics.h` and
`of3dUtils.h`. It skips deprecated aliases. The generated API replaces the
handwritten box and sphere wrappers. Position arguments accept an `of.Vec3`
or an object with numeric x, y and z fields. Resolution getters return a
number, an `of.Vec2` or an `of.Vec3`, matching the native return type.

```js
function draw() {
    of.background(20);
    of.translate(of.getWidth() / 2, of.getHeight() / 2);
    of.rotateYDeg(of.getElapsedTimef() * 30);
    of.drawAxis(100);
    of.drawBox(new of.Vec3(80, 0, 0), 40);
    of.drawIcoSphere(-80, 0, 0, 25);
}
```

Run `ofJsRuntime -f ofJsRuntime/tests/graphics3d.js` from the addon root.
The script prints `GRAPHICS 3D PASS` after testing all 22 functions.

## Utilities

The `utils` module generates time, platform, environment, version, URL,
string and conversion bindings from `ofUtils.h`. Run
`ofJsRuntime -f ofJsRuntime/tests/utils.js` and look for `UTILS PASS`.

```js
const words = of.splitString(" one , , two ", ",", true, true);
const label = of.joinString(words, " + ");
const edited = of.stringReplace(label, "one", "three");
const stamp = of.getTimestampString("%Y-%m-%d");
const padded = of.toString(7, 3, "0");
```

String edits return new strings. UTF-8 helpers use code point offsets.
Search and replacement require a nonempty search string. Numeric hex and
binary encoders use 32-bit integers. String encoders operate on UTF-8 bytes.
64-bit clock and integer values are JavaScript numbers, so integers above
Number.MAX_SAFE_INTEGER can lose precision. Formatting supports numeric
values, ASCII fill characters and widths or precisions from 0 to 4096.

The generator excludes deprecated APIs, generic STL operations, ambiguous
target-type and single-byte conversions, blocking sleeps, disk capture,
process execution and browser launches. Run `--module utils --coverage` for
the decision on each declaration.

## Application and window controls

The `appRunner` module targets the current openFrameworks window. For example,
use this setup function to select a 60 Hz simulation step and set a frame limit.

```js
function setup() {
    of.setWindowTitle("Fixed step");
    of.setWindowShape(960, 540);
    of.setFrameRate(60);
    of.setTimeModeFixedRate(of.getFixedStepForFps(60));
}
```

Fixed steps use nanoseconds. `of.getLastFrameTime()` returns seconds.
Use `of.setTimeModeSystem()` to restore real time. Window size and rectangle
queries return `of.Vec2` and `of.Rect`. The rectangle starts at the window's
local origin. Query `of.getWindowPositionX()` and `of.getWindowPositionY()`
for its screen position. `of.exit(status)` requests a clean shutdown.

The runtime owns startup, window creation, renderers and the application loop.
Native handles and system clipboard access are omitted. The math and utility
modules already register random positions and frame numbers.

Run `ofJsRuntime -f ofJsRuntime/tests/appRunner.js` on a graphical desktop.
The test resizes its window, checks timing and geometry, then prints
`APP RUNNER PASS` and exits.

## Color

The `color` module reads the `ofColor_` class template and generates `of.Color`
for 8-bit channels. Colors are plain JavaScript values, so they need no native
handle or cleanup. Each native operation copies the channels to an `ofColor`
and returns the result.

```js
const c = new of.Color(255, 120, 40);
c.setHueAngle(200).setBrightness(180);
const faded = c.getLerped(of.Color.cornflowerBlue, 0.5);
of.setColor(faded);
```

Setters modify the color and return it. Named colors return a fresh copy on
each access. One numeric constructor argument is a gray level, two are gray
and alpha, as in C++. Native operations use whole channels from 0 to 255 and
saturate values outside that range. Hue arguments outside their range throw.

The runtime's earlier `lerp()` and `clamp()` still return new colors. Their
native, modifying versions are `lerpInPlace()` and `clampInPlace()`. Likewise
`fromHSB()` takes degrees and 0 to 1 fractions, while the native `fromHsb()`
takes 0 to 255 for every component. C++ operators and float colors are omitted.

Run `ofJsRuntime -f ofJsRuntime/tests/color.js` and look for `COLOR PASS`.

## Polyline

The `polyline` module reads the `ofPolyline_` class template and generates
`of.Polyline`, a wrapper around a native `ofPolyline`.

```js
const line = new of.Polyline([{x: 20, y: 20}, {x: 200, y: 80}]);
line.bezierTo(250, 100, 300, 200, 200, 300).close();

function draw() {
    line.getSmoothed(5).draw();
    of.drawCircle(line.getPointAtPercent(of.getElapsedTimef() * 0.1 % 1), 5);
}
```

Points are objects with x, y and an optional z. Methods that return nothing in
C++ return the polyline. `getVertices()`, `getVertex()` and iteration return
copies, so use `setVertex()` to change a point. To keep a polyline across saves,
store `getVertices()` with `useState`.

`arc()` and `arcNegative()` read seven numbers as x, y, radii, angles and a
resolution. For a 3D center, pass a point or all eight numbers. The nearest
index of `getClosestPoint()`, references and iterators are not exposed.

Resampling differs from C++, which often returns the end point twice.
`getResampledByCount(n)` returns exactly `n` points, or 2 if `n` is smaller. Open lines
include both ends. Closed lines get `n` different points, so the first one is not
repeated. `getResampledBySpacing()` does not repeat a point at the end either. Lines
without length are returned unchanged. Resampling is limited to a million points, and throws if the points are so far apart
(about 1e19) that the length overflows. `of.insidePoly()` is written by hand.

Run `ofJsRuntime -f ofJsRuntime/tests/polyline.js` and look for `POLYLINE PASS`.

## Mesh

The `mesh` module reads the `ofMesh_` class template and generates `of.Mesh`,
a wrapper around a native `ofMesh`.

```js
const mesh = of.Mesh.icosphere(100, 3).flatNormals();
const line = new of.Mesh(of.PRIMITIVE_LINE_STRIP, [{x: 0, y: 0}, {x: 50, y: 80}]);
line.addColors([of.Color.red, of.Color.blue]);

function draw() {
    mesh.drawWireframe();
    line.draw();
}
```

Modes are constants such as `of.PRIMITIVE_LINES` or the runtime's earlier names
such as `"lines"`. The earlier separate coordinates of `addVertex()`,
`addNormal()`, `addColor()` and `addTexCoord()` still work. Separate color
channels are 0 to 1 floats, while color objects use 0 to 255 components.
Getters return copies, so use `setVertex()` and similar to change a value.

Typed arrays are much faster for large meshes, because each call copies all data at once:

```js
const data = mesh.getVertexData(); // Float32Array with x, y, z
for (let i = 2; i < data.length; i += 3) data[i] = 20 * of.noise(data[i - 2] * 0.01, time);
mesh.setVertexData(data);
```

Likewise there are `getNormalData()` (x, y, z), `getColorData()` (r, g, b, a as 0 to 1 floats),
`getTexCoordData()` (u, v) and `getIndexData()` (`Uint32Array`), each with a setter that replaces all
values. The setters are written by hand in `mesh.py`. They reject other kinds of arrays, incomplete
points and numbers that are not finite.

Drawing throws if an index refers to a missing vertex. It leaves out normals,
colors or texture coordinates if there are fewer than vertices, and ignores an
unpaired last point in `PRIMITIVE_LINES` mode. `smoothNormals()`,
`flatNormals()`, `getFaceNormals()` and `mergeDuplicateVertices()` need indices,
which `setupIndicesAuto()` adds.
As in C++, `getFaceNormals()` returns one item per index and fills only the
first of each three, unless its argument is true.

Primitive subdivisions are limited to 4096 and icosphere iterations to 8.
`save()` writes text PLY files, because the native binary format cannot be read
back. Pointers and face objects are not exposed.

Run `ofJsRuntime -f ofJsRuntime/tests/mesh.js` and look for `MESH PASS`.

## Path

The `path` module generates `of.Path`, a wrapper around a native `ofPath` with
fills, strokes, curves, holes and several subpaths.

```js
const path = new of.Path();
path.rectangle(0, 0, 200, 200).circle(100, 100, 60); // the circle is a hole
path.setFillColor(of.Color.orange).setStrokeColor(of.Color.white).setStrokeWidth(2);

function draw() {
    path.draw(100, 100);
}
```

Colors use 0 to 255 components. Choose a fill rule with, for example,
`setPolyWindingMode(of.POLY_WINDING_NONZERO)`. `getOutline()` returns copies as
`of.Polyline` objects and `getTessellation()` returns a copy as an `of.Mesh`.

Unlike `of.Polyline`, seven numbers passed to `arc()` include a z coordinate.
Set the resolution with `setCircleResolution()` instead. Paths always record
commands, so `setMode()` and native command references are not exposed.

Run `ofJsRuntime -f ofJsRuntime/tests/path.js` and look for `PATH PASS`.

## Pixels

The `pixels` module reads the `ofPixels_` class template and generates
`of.Pixels` for 8-bit channels.

```js
const pixels = image.getPixels();
const data = pixels.getData(); // Uint8ClampedArray
for (let i = 0; i < data.length; i++) data[i] = 255 - data[i];
image.setFromPixels(pixels.setData(data));
```

`getData()` returns a copy, so write changes back with `setData()`. Use these for
whole images, because an element of a typed array is much faster than a call of `getColor()` or `setColor()`.
`Image`, `VideoPlayer` and `VideoGrabber` have `getPixels()`, which also returns
a copy. `Fbo.readToPixels(pixels)` fills the given or new pixels and returns
them. The video methods are written by hand in `pixelAccess.h`.

A number passed to `allocate()` is a channel count. Formats are the strings
`gray`, `gray_alpha`, `rgb`, `bgr`, `rgba` and `bgra`, also available as constants
such as `of.PIXELS_BGR`. Planar video formats, image types and native iterators
are not exposed. Indices passed to `getColor()` and `setColor()` count channels,
like the result of `getPixelIndex()`.

Some native functions read out of bounds or give wrong results, so the module
replaces them: `resize()`, `resizeTo()`, `rotate90()`, `rotate90To()`,
`mirrorTo()` and `setNumChannels()`. Nearest neighbor sampling uses pixel centers
and can differ from C++ by one source pixel. New memory is set to zero. As in
C++, reducing to one channel keeps only red.

Run `ofJsRuntime -f ofJsRuntime/tests/pixels.js` and look for `PIXELS PASS`.

## Image

The `image` module reads the `ofImage_` class template and generates `of.Image`
for 8-bit channels. It replaces the handwritten wrapper.

```js
const photo = new of.Image("photo.jpg");
photo.resize(400, 300).setImageType(of.IMAGE_GRAYSCALE);
photo.save("small.jpg", of.IMAGE_QUALITY_HIGH);
const png = photo.saveToBytes(); // Uint8Array
const copy = new of.Image();
copy.load(png);

function draw() {
    photo.draw(20, 20);
    photo.drawSubsection(440, 20, 100, 100, 50, 50);
}
```

Paths are relative to the data folder. Loading returns false on failure and leaves
an empty image. The load settings `accurate`, `exifRotate` and `grayscale` apply
only to JPEG files. `of.loadImage(pixels, path)` and `of.saveImage(pixels, path)`
work without a texture. `save()` returns whether it succeeded.

Call `update()` after `setColor()` to change what is drawn, as in C++. Other edits
update the texture themselves. The runtime's earlier forms still work:
`allocate(w, h)` creates an RGBA image and `setColor(x, y, r, g, b, a)` takes
separate channels. Fractional pixel positions and sizes are truncated. Positions
outside the image throw.

The module works around native problems. New memory is set to zero. Grayscale
conversion uses the correct red and blue weights, and rotating a screen capture
keeps its colors. `grabScreen()` with an odd width no longer comes back empty
after reading a texture or FBO. Float and 16-bit images are not
exposed. `setCompression()` is omitted because openFrameworks never applies it.

Run `ofJsRuntime -f ofJsRuntime/tests/image.js` and look for `IMAGE PASS`. The
test logs the errors of its failed loads.

## Texture

The `texture` module reads the `ofTexture` class and generates `of.Texture`. The
`textureSettings` module generates the free functions of the same header, such as
`of.disableArbTex()`, and constants such as `of.GL_RGBA32F`.

```js
const values = new of.Texture().loadData(new Float32Array(256 * 4), 256, 1);

function draw() {
    shader.begin();
    shader.setUniformTexture("values", values, 1);
    shader.setUniformTexture("photo", image, 2);
    of.drawRectangle(0, 0, 400, 400);
    shader.end();
    fbo.getTexture().drawSubsection(420, 20, 100, 100, 50, 50);
}
```

`getTexture()` of `Image`, `Fbo`, `VideoPlayer` and `VideoGrabber` returns a view
that looks up the texture on every call, so it follows later allocations and
frames. Images and FBOs live as long as their views. A view of a video throws after
`destroy()`. Only owners can allocate or clear their textures, and `loadData()` on
a view needs data of the same size. These views and `setUniformTexture()` are
written by hand in `textureStore.h` and `textureAccess.h`.

`loadData()` takes `of.Pixels` or a `Uint8Array`, `Uint16Array` or `Float32Array`
with a size. Unlike C++, it allocates the texture again if the size differs, keeping
its format. `readToPixels()` and `readToFloats()` copy the texture back. They are
slow and need desktop OpenGL. After `loadScreenData()` the rows are upside down, as
in C++.

As in openFrameworks, textures use `GL_TEXTURE_RECTANGLE` with pixel coordinates by
default. Repetition and mipmaps need `GL_TEXTURE_2D`, so call `of.disableArbTex()`
before allocating. The module throws where C++ fails silently or only warns once.
New memory is set to zero. To use a video as an alpha mask, draw it to an `of.Fbo`
first. There is no `clone()`, because C++ copies share one OpenGL texture. Swizzles
had no effect with OpenGL 2.1 on macOS. Raw OpenGL names, buffer objects and image
units are not exposed.

Run `ofJsRuntime -f ofJsRuntime/tests/texture.js` and look for `TEXTURE PASS`. The
test logs warnings about its empty textures.

## FBO

The `fbo` module generates `of.Fbo`. It replaces the handwritten wrapper.

```js
const fbo = new of.Fbo().allocate({
    width: 640, height: 480, numSamples: 4, useDepth: true,
    colorFormats: [of.GL_RGBA8, of.GL_RGBA32F]
});
fbo.activateAllDrawBuffers(); // shaders can now write to both textures

function draw() {
    fbo.begin();
    of.clear(0, 0, 0, 255);
    shader.begin();
    mesh.draw();
    shader.end();
    fbo.end();
    fbo.getTexture(1).draw(0, 0);
}
```

`allocate(w, h, format, samples)` includes depth and stencil buffers, while settings
only include them on request. Unknown settings throw. As in C++, only the first color
buffer is active after allocating. `getDepthTexture()` needs `useDepth` and
`depthStencilAsTexture`. Read depth values with `readToFloats()`.

`setActiveDrawBuffers()` and the functions that clear a single buffer also work outside
`begin()` and `end()`. The latter need OpenGL 3. `clearColorBuffer(index, color)` only
affects active buffers. FBOs without any color buffer failed with OpenGL 2.1 on macOS.

The module works around native problems. Allocating again uses the new color format, and
new memory is set to zero. After an inner FBO ends, drawing continues correctly in the
outer one. Calling `begin()` on an FBO that is empty or already open throws, as does
`end()` in the wrong order. If a callback leaves an FBO open, for example because of an
exception, the runtime closes it and logs a warning (`Registry::Scope`). Otherwise the
window would stay black.

Raw OpenGL objects and manual attachments are not exposed. There is no `clone()`, because
C++ copies share one framebuffer.

Run `ofJsRuntime -f ofJsRuntime/tests/fbo.js` and look for `FBO PASS`. The test logs one
expected error and warning.

## Shader

The `shader` module generates `of.Shader`. It replaces the handwritten wrapper.

```js
const shader = new of.Shader();
shader.setup({
    shaderFiles: { [of.GL_VERTEX_SHADER]: __dirname + "/basic.vert" },
    shaderSources: { [of.GL_FRAGMENT_SHADER]: source },
    intDefines: { COUNT: 8 } // replaces the value of "#define COUNT 1"
});

function draw() {
    if (!shader.isLoaded()) return;
    shader.begin();
    shader.setUniform4f("tint", of.Color.orange).setUniform2fv("points", [0, 0, 0.5, 1]);
    shader.setUniformMatrix4f("view", of.getCurrentMatrix(of.MATRIX_MODELVIEW));
    of.drawRectangle(0, 0, 400, 400);
    shader.end();
}
```

`load(name)` adds `.vert` and `.frag`, while `load(vert, frag, geom)` takes complete paths.
Unlike C++, `load()` and `setup()` return false if compiling or linking fails, and the
shader is then not loaded. The log contains the error. Using a shader that is not loaded
throws. Geometry shaders need layout qualifiers, so OpenGL 3.2.

Colors have components from 0 to 255 and reach the shader as 0 to 1. Functions ending in
`v` and the matrix functions take arrays and derive the count from the length. Matrices are
column by column. As in C++, unknown uniforms are ignored, because compilers remove unused
ones, and so are uniforms of another type, such as `setUniform1f()` for an `int`. Set
arrays as a whole, because openFrameworks does not find names such as `values[1]`.

The module works around native problems. Uniforms can be set at any time after loading. In
C++ they reach the wrong program outside `begin()` and `end()`. After an inner shader ends,
drawing continues with the outer one. If a callback leaves a shader open, the runtime ends
it and logs a warning. `end()` in the wrong order throws.

Compute shaders, transform feedback, uniform blocks and raw OpenGL objects are not exposed.
`setUniformTexture()` is written by hand in `textureAccess.h`.

Run `ofJsRuntime -f ofJsRuntime/tests/shader.js` and look for `SHADER PASS`. The test logs
the errors of its failed loads, one expected exception and warnings about open shaders.

## Font

The `font` module reads the `ofTrueTypeFont` class and generates `of.Font`. The `unicode`
and `alphabet` modules generate the character ranges `of.Unicode` and `of.Alphabet`.

```js
const font = new of.Font();
font.load({
    fontName: of.TTF_SANS, fontSize: 40, contours: true,
    ranges: [of.Unicode.Latin1Supplement, ...of.Alphabet.Greek]
});
const outlines = font.getStringAsPoints("Ω", true, false)[0].getOutline(); // of.Polyline objects

function draw() {
    font.drawString("Größe Ω", 40, 80);
    const box = font.getStringBoundingBox("Größe Ω", 40, 80);
    of.noFill();
    of.drawRectangle(box.x, box.y, box.width, box.height);
    font.drawStringAsShapes("Größe Ω", 40, 160);
}
```

`load(name, size)` takes a file relative to the data folder, or the name of a system font.
As in C++, it includes Latin characters with accents by default and leaves out characters
that were not loaded. Shapes and outlines need `contours`. To read outlines, pass false for
`filled`, because filled paths have none. `drawString()` with a font that is not loaded
only logs an error, while measuring throws. The earlier names `getStringWidth()` and
`getStringHeight()` still work.

`getFontTexture()` returns a view, see Texture. `getStringTexture()` returns a new texture
whose first baseline is at `getLineHeight() + getDescenderHeight()`. Create it once instead
of in every frame.

The module works around native problems in `fontAccess.h`. Fonts without outlines, such as
color emoji, crash the native loader, as do shapes of text with tabs. Here loading returns
false and logs the reason, and tabs are left blank. To check this, glyphs are loaded twice.
System fonts are checked only on macOS, font files everywhere. Glyphs that reach over the
edge of a string texture are complete, and `getStringAsPoints()` keeps `simplifyAmt`. Spaces
are always loaded, because otherwise they have no width.

Fonts that contain bitmaps for a size, such as Monaco with 9, need another size or no
antialiasing. There is no `clone()`, because C++ copies share one texture.

Run `ofJsRuntime -f ofJsRuntime/tests/font.js` and look for `FONT PASS`. The test logs the
errors of its failed loads.

## Node, camera and easy camera

The `node`, `camera` and `easyCam` modules read `ofNode`, `ofCamera` and `ofEasyCam`, and
generate `of.Node`, `of.Camera` and `of.EasyCam`. The JavaScript classes inherit from each
other as in C++, so each module covers only the functions of its own class.

```js
const cam = new of.EasyCam(), arm = new of.Node(), hand = new of.Node();
hand.setParent(arm).setPosition(100, 0, 0);
cam.setDistance(500).enableInertia().addInteraction(of.EasyCam.TRANSFORM_ROTATE, 2);

function draw() {
    arm.rotateDeg(1, 0, 0, 1);
    cam.begin();
    hand.transformGL();
    of.drawBox(40);
    hand.restoreTransformGL();
    cam.end();
    const p = cam.worldToScreen(hand.getGlobalPosition());
    of.drawBitmapString("hand", p.x, p.y);
}
```

A child keeps its parent alive until `clearParent()` or until the parent is destroyed.
Quaternions are objects with x, y, z and w, matrices arrays of 16 numbers. Mouse buttons are
0 for left, 1 for middle and 2 for right. Views that a script leaves open, for example because
of an exception, are closed when the call into JavaScript returns. The earlier names `tilt()`,
`pan()`, `roll()` and `reset()` still work. `reset()` of an `of.EasyCam` now also resets its
target, as in C++. In an FBO, viewports count from the bottom, as with `of.viewport()`.

`nodeStore.h` works around native problems. Parents that would form a cycle are rejected
instead of crashing. `setParent(parent, true)` keeps the global transform for rotated and
scaled parents too. `lookAt()` accepts up vectors that point to the target, and `lookAt()`
and `orbitDeg()` are right for nodes with a parent. Rotation axes and quaternions need no
length of 1. `of.EasyCam` has its automatic distance in the first frame, and also without
mouse input. `setTranslationKey()` and `disableMouseMiddleButton()` take effect.

`setTarget(node)` uses the current global position of the node and does not follow it.
`getTarget()` returns a copy. `clone()` of an `of.EasyCam` returns an `of.Camera` that does
not react to the mouse. An `of.EasyCam` with a parent mixes local and global positions in
C++, so put its content under a node instead. If it draws to an FBO, pass the area of the
window where the FBO is shown to `setControlArea()`.

Run `ofJsRuntime -f ofJsRuntime/tests/camera.js` and look for `CAMERA PASS`. The test logs
warnings for the views that it leaves open. It does not simulate mouse input.

## Video player and grabber

The `videoPlayer` and `videoGrabber` modules generate `of.VideoPlayer` and `of.VideoGrabber`.
They replace the handwritten wrappers.

```js
const movie = new of.VideoPlayer();
movie.setLoopState(of.LOOP_PALINDROME).setVolume(0.5);
movie.load("movies/fingers.mp4");
movie.play();

function draw() {
    movie.update().draw(20, 20);
    if (movie.isFrameNew()) console.log(movie.getPixels().getColor(10, 10));
}
```

`getPixels()` copies the current frame, `getPixelColor(x, y)` reads one pixel without a copy
and returns black outside the frame, and `getTexture()` returns a view, see Texture. The
earlier names `pause()` and `setLoop()` still work. A video stops when its wrapper becomes
unreachable, so keep players and grabbers in a variable.

`videoAccess.h` works around native problems. Drawing or setting an anchor after `close()`
reads an empty list, and some grabber functions crash before `setup()`. A failed `load()` can
return true and keep the earlier video. Here it returns false and closes that video. Before
the first frame, pixels are black instead of uninitialized, and the position is 0 instead of
infinite. A video that starts paused always reports its first frame, and videos from
`loadAsync()` have pixels. Volume, speed and loop state can be set before `load()` and are
kept for later videos. By default, `load()` loops and `loadAsync()` does not, as in C++.
`setup()` closes an earlier camera session, and `listDevices()` works after `close()`.

On macOS, the grabber supports only `of.PIXELS_RGB`, because the native one swaps or drops
channels of other formats. Seeking takes some frames, so `getPosition()` changes later.

Run `ofJsRuntime -f ofJsRuntime/tests/video.js` and look for `VIDEO PASS`. The test logs the
errors of its failed loads. It lists cameras but does not open one, so test the grabber with
`examples-js/video/grabber.js`.

## Sound player and stream

The `soundPlayer` and `soundStream` modules generate `of.SoundPlayer` and `of.SoundStream`.
They replace the handwritten wrappers in `audio.h`.

```js
const beat = new of.SoundPlayer();
beat.setVolume(0.5).setLoop();
beat.load("sounds/beat.wav");
beat.play().setPosition(0.25);

const output = new of.SoundStream();
output.setup({ numOutputChannels: 2, bufferSize: 512 });
output.pushOutputSamples([0.1, -0.1]); // left, right
```

`setup()` takes the fields of `ofSoundStreamSettings`. `inDevice` and `outDevice` are devices
from `getDeviceList()` or their `deviceID`. The earlier `setupInput()` and `setupOutput()`
still work. Sounds and streams stop when their wrapper becomes unreachable, so keep them in a
variable.

Scripts cannot run on the audio thread, so there are no audio callbacks. `soundAccess.h`
queues the samples from `pushOutputSamples()` for the audio thread, which plays silence when
the queue is empty. The queue holds at least 32768 samples and drops what does not fit.
`setup()` and `close()` clear it. `getInputSamples()` returns only the latest buffer, so
scripts miss input when buffers are shorter than a frame.

`soundAccess.h` also works around native problems. `setup()` returns true after most errors.
Here it returns false. It finds missing devices and channels at once, but waits three seconds
for other errors, such as an unsupported sample rate. Volume, pan, speed, loop and multi play
can be set before `load()` and are kept for later sounds.

On macOS, the native player restarts the sound in `setPosition()`, plays it once more after a
pause, and stays silent after the audio device or its sample rate changes. Here seeking and
pausing work, and a sound continues on the changed device. Seeking has no effect on a stopped
sound. With `setMultiPlay()`, pausing, seeking and settings affect only the first copy, but
`stop()` stops all.

Global functions such as `ofSoundStopAll()` and `ofSoundGetSpectrum()` are not generated,
because they do nothing on macOS.

Run `ofJsRuntime -f ofJsRuntime/tests/sound.js` and look for `SOUND PASS`. The test logs the
errors of its failed loads and setups. It does not open a microphone, so test input with
`examples-js/sound/audio-input.js`.

## Serial port

The `serial` module generates `of.Serial`. It replaces the handwritten wrapper in `serial.h`.

```js
const serial = new of.Serial();
serial.setup("cu.usbmodem1101", 115200); // name, path or index in getDeviceList()

function update() {
    let line;
    while ((line = serial.readLine()) !== null) console.log(line);
}
```

`readLine()` returns null until a complete line has arrived, or until 65536 bytes have. It
removes `\n` or `\r\n`. `readBytes()` returns a `Uint8Array`. `readString()` replaces bytes
that are not UTF-8, and can split a character that has not arrived completely, so prefer the
other two for text beyond ASCII. `readByte()` returns `of.SERIAL_NO_DATA` or
`of.SERIAL_ERROR` if there is no byte. `writeByte()` returns whether it succeeded, as in C++,
so it no longer supports chaining. `listDevices()` returns the devices, as before.

`serialAccess.h` works around native problems. `setup()` closes an earlier connection instead
of leaking it, and rejects files that are not serial ports. On macOS it also turns off echo and
line editing, which virtual ports can have.

A baud rate that the native class does not know becomes 9600 with an error in the log, except
on Windows. Writing waits up to ten seconds if the device does not accept data, and `drain()`
waits without a limit.

Run `python3 ofJsRuntime/tests/serial_port.py /path/to/ofJsRuntime` and look for `SERIAL PASS`.
It connects `ofJsRuntime/tests/serial.js` to a virtual port, so it needs macOS or Linux but no
device. Without the Python script, the JavaScript test only checks functions of closed ports.

## Vectors and rectangles

The `vec2`, `vec3` and `rect` modules generate `of.Vec2`, `of.Vec3` and `of.Rect` from
`ofVec2f`, `ofVec3f` and `ofRectangle`. They replace the handwritten classes in
`mathBindings.h`. `emitters/values.py` emits them. Their fields live in JavaScript, and each
native call builds a temporary C++ object, so the results have single precision.

```js
const box = new of.Rect(0, 0, 64, 48);
box.scaleTo(of.getCurrentViewport(), of.SCALEMODE_FILL).alignTo({ x: 0, y: 0 }, "left", "top");
const v = new of.Vec3(1, 0, 0).getRotated(90, { x: 0, y: 0, z: 1 }).mul(20);
```

The earlier methods remain in JavaScript, with double precision. Methods of vectors return new
vectors, and only `set()` changes one. The C++ functions that change a vector, such as
`limit()`, are therefore excluded. Use `getLimited()` and the like. The constructors and `set()`
also accept objects. `new of.Vec2(5)` still means x = 5 and y = 0, unlike in C++.

Methods of rectangles change the rectangle and return it, as in C++. The earlier `scale()`,
`translate()` and `expand()` return new rectangles, so the C++ functions are named
`scaleInPlace()` and `translateInPlace()`. `intersects()` now follows C++: rectangles that only
touch do not intersect. C++ distinguishes scale and aspect ratio modes by their enum type.
Here the constants are strings, such as `of.ALIGN_HORZ_LEFT`, which is `"left"`.

`angle()` and `isAligned()` of `of.Vec3` do not use the native functions, which return NaN and
false for some parallel vectors.

Run `ofJsRuntime -f ofJsRuntime/tests/geometry.js` and look for `GEOMETRY PASS`.

## Input events

The `events` module generates the mouse and key queries, `of.sendMessage()` and
the `of.KEY_*` and `of.MOUSE_BUTTON_*` constants from `ofEvents.h`.

```js
function keyPressed(key) {
    if (key === of.KEY_LEFT && of.getKeyPressed(of.KEY_SHIFT)) previousPage();
}
```

Without an argument, `of.getKeyPressed()` and `of.getMousePressed()` test for
any key or button. Pressing a modifier calls `keyPressed` twice, first with the
general key such as `of.KEY_SHIFT` and then with `of.KEY_LEFT_SHIFT` or
`of.KEY_RIGHT_SHIFT`.

The sketch callbacks are not generated. `jsRuntime.h` calls them, and an
application forwards its own events as `ofJsRuntime/src/ofApp.cpp` does.
`of.sendMessage(text)` calls `gotMessage(text)` before it returns. Messages sent
while the script loads or during `setup()` are not delivered. Text with a NUL
character is rejected. C++ code must send messages from the main thread.

The generator excludes `ofEvents()` and the listener registration templates.
Run `ofJsRuntime -f ofJsRuntime/tests/events.js` and look for `EVENTS PASS`.
The test logs two expected errors, from a failing and an endless callback.

## Lights and materials

The `light` and `material` modules read `ofLight` and `ofMaterial` and generate `of.Light`
and `of.Material`. The `lighting` module adds the functions of `ofLight.h`. A light is a
node, so it has all functions of `of.Node`.

```js
const light = new of.Light().setPosition(200, 300, 400).enable();
const material = new of.Material().setup({ diffuse: new of.Color(200, 40, 40), roughness: 0.3 });

function draw() {
    cam.begin();
    material.begin();
    of.drawSphere(0, 0, 0, 100);
    material.end();
    cam.end();
}
```

With the default renderer, lights only affect what is drawn between `begin()` and `end()` of
a material. The fixed renderer of OpenGL 2.1 also needs `of.enableLighting()`, and has neither
PBR nor material textures nor area lights. A light goes out when a script drops it, so keep it
in a global variable.

Colors use 0 to 255 with fractions. Lights accept higher values to be brighter than white.
`setup()` takes the settings of `ofMaterialSettings`, resets all others to their defaults and
keeps the textures. A material uses PBR if a setting such as `metallic` or `roughness` is
present, unless `isPbr` is false. Settings, textures and uniforms may change between
`begin()` and `end()`.

Texture functions take an `of.Texture`, or an image, FBO or video. The material looks up the
texture in every `begin()`, so videos and reallocated FBOs work, and ignores it until it is
allocated. Materials need `GL_TEXTURE_2D`, so call `of.disableArbTex()` before creating
textures. `loadTexture()` does this itself. `postFragment` and `setShaderMain()` add GLSL
code, which reads the values of `setCustomUniform1f()` and its relatives.

`lightAccess.h` and `materialStore.h` work around native problems. `setup()` no longer turns
every material into PBR. A changed shader definition or a new uniform recompiles the shader.
Spotlights below 45 degrees reach PBR materials, and
directional lights have the same direction in both renderers. A light follows all ancestors, not only its
parent. Materials nest, and those that a script leaves open are closed when the call into
JavaScript returns.

In the PBR shader of openFrameworks, the direction of a light is its position as seen from the
world origin. Point lights and spotlights therefore look wrong on objects far from the origin.
Phong materials do not have this problem. Metallic materials look dark without a cube map.

Run `ofJsRuntime -f ofJsRuntime/tests/material.js` and look for `MATERIAL PASS`. The test logs
errors for a missing file and warnings for the materials that it leaves open.

## Shadows and cube maps

The `shadow` module reads `ofShadow`, and the `cubeMap` module `ofCubeMap`. Both need the
default renderer.

```js
const light = new of.Light().setPosition(0, 500, 300).lookAt(0, 0, 0).setSpotlight(35).enable();
light.getShadow().setEnabled(true).setNearClip(100).setFarClip(1200);
const sky = new of.CubeMap();
sky.load("panorama.hdr", 512);

function draw() {
    light.renderShadow(scene); // draws the scene as seen from the light
    cam.begin();
    scene();
    sky.draw();
    cam.end();
}
```

A shadow belongs to its light, so `of.Shadow` has no constructor for scripts. It keeps the
light alive. `renderShadow()` calls the function once for every pass of the depth map, which
is six times for point lights, and not at all while the shadow is off. The native functions
`beginShadowDepthPass()` and `endShadowDepthPass()` also exist. Render the shadows in every
frame, because other lights that come or go may clear the depth maps. Only things between
`begin()` and `end()` of a material receive shadows.

The shadow of a directional light covers an area around the position of the light.
`setDirectionalBounds()` sets its size. Below OpenGL 4, which includes the default window,
only one point light can have a shadow. Other types of lights can have up to 64 each.
Materials that move vertices need `setDepthShaderMain()`, whose `main()` passes the position
to `sendShadowDepthWorldPosition()`.

A cube map comes from a panorama with a ratio of 2:1. It lights all PBR materials while it is
enabled. If there are several, the first enabled one is used. Only `.hdr` and `.exr` files
contain enough information for light and reflections. With other images, materials get a
neutral light, and `draw()` shows them darker. `useCache` stores the calculated maps as files.

`lightAccess.h`, `cubeMapAccess.h` and `cubeMapStore.h` work around native problems:

- Lights and shadows get their numbers at different times, so a shadow could belong to another
  light. A light now takes both numbers in its constructor. A light that was never enabled
  therefore ends the full brightness that materials have without any light.
- Several shadows of one type shared a depth map in the first frame.
- A light that points straight down had no valid view matrix.
- Passes ended in the framebuffer of the window, and needed `of.enableDepthTest()`.
- Any cube map changed the look of PBR materials, even an empty or destroyed one. Shaders did
  not notice a cube map that was loaded later.
- `setup()` of a material with a depth shader could crash the next pass. Changed definitions
  and sources did not reach the depth shader.
- Destroyed lights still counted, so materials stayed black after a hot reload without lights.

`setUseBrdfLutTexture()` is skipped, because the native PBR shader does not compile with it.

Run `ofJsRuntime -f ofJsRuntime/tests/shadow.js` and look for `SHADOW PASS`. The test uses a
panorama from the examples of openFrameworks. It logs errors for a missing file, and a warning
for a pass that it leaves open.

## Files and folders

Four modules read `ofFileUtils.h`. `file` and `directory` generate `of.File` and
`of.Directory`, `filePath` the functions of `of.FilePath`, and `files` the functions for the
data path.

```js
of.bufferToFile("settings.json", JSON.stringify({ speed: 3 }));
const settings = JSON.parse(of.stringFromFile("settings.json") ?? "{}");

const folder = new of.Directory("images").allowExt("png");
folder.listDir();
folder.sort();
for (const file of folder) console.log(file.getFileName(), file.getSize());
```

Relative paths start in the data folder. A script can reach every file that the user of the
application can, so only run scripts that you trust.

`ofBuffer` has no class of its own. Reading returns a `Uint8Array` or a string, or null if it
fails. Writing takes both and returns false if it fails, also when the disk is full. Text is
UTF-8. `readLine()` reads long files in steps. Bytes and text pass through
`_ofxChoc_read()`, `_ofxChoc_decode()` and their counterparts in `ownership.h`, because CHOC
cuts strings at NUL characters. Paths with a NUL character are rejected.

`fileAccess.h` works around native problems:

- `moveTo()` without `overwrite` replaced an existing file. Copying or moving a file onto
  itself with `overwrite` deleted it, and a folder could be copied into itself.
- Opening a missing file for reading returned true. Failed writes were not reported.
- Moving a file that is open for writing emptied it. It is now closed, and `changeMode()`
  opens it again.
- `create(path)` emptied the file that was open before.
- An absolute path to a link stood for its target, so `remove()` deleted the target.
- `exists()` and `create()` of a closed folder returned true.
- `createEnclosingDirectory()` returned false for new folders.
- `SORT_NATURAL` only sorted names that are pure numbers. Now "frame2" precedes "frame10".

Scripts cannot remove, move or replace the data folder or a folder that contains it, also not
through an empty path. `listDir()` returns the files in no particular order until `sort()` is
called. `of.setDataPathRoot()` and `of.disableDataPath()` stay in effect after a hot reload.

Run `ofJsRuntime -f ofJsRuntime/tests/files.js` and look for `FILES PASS`. The test logs many
expected errors.

## Parameters

The `parameter` and `parameterGroup` modules read `ofParameter.h` and generate `of.Parameter`
and `of.ParameterGroup`.

```js
const radius = new of.Parameter("radius", 20, 1, 100);
const fill = new of.Parameter("fill", new of.Color(255, 0, 0));
const settings = new of.ParameterGroup("settings", radius, fill);
settings.addListener(parameter => console.log(`${parameter.getName()} is ${parameter}`));

radius.set(30);
of.drawCircle(100, 100, radius * 2);
of.bufferToFile("settings.json", JSON.stringify(of.serialize(settings)));
```

The first value sets the type, which cannot change later. Types are number, boolean, string,
`of.Color`, `of.Vec2`, `of.Vec3` and `of.Rect`. `of.Parameter.int()` creates one for whole
numbers. Without a value, the parameter only has `trigger()`. Numbers are `double` in C++, and
colors whole numbers from 0 to 255. `getMin()` and `getMax()` describe the range for user
interfaces. As in C++, `set()` does not enforce it.

`group.get()` returns a new object for the same parameter, so compare with `isReferenceTo()`.
A change calls the listeners before `set()` returns. Errors in listeners are logged. A listener
that changes its own parameter does not run again. `disableEvents()` affects the changes made
through one object only, except for parameters without a value. A listener keeps its parameter
alive until `removeListener()` or a hot reload.

`of.serialize()` writes the same text values as `ofSerialize()` in C++, with all digits.
`of.deserialize()` also accepts numbers and booleans, and skips invalid values with a warning.

`parameterAccess.h` works around native problems:

- Reading a missing name or position of a group was undefined.
- Groups lost track of parameters with equal names, and of those renamed later. `add()` and
  `setName()` now throw an error in these cases. Names are equal if only spaces or punctuation
  that become underscores differ.
- A group that contains itself caused endless recursion. `add()` throws an error.
- `clear()` only emptied one reference of the group.
- A group still reported parameters that were removed from it.
- Invalid text was read as 0, and the text of rectangles could not be read again.

`add()` throws an error in listeners, because the native loop over the groups of a parameter
does not allow it. A group that was removed from another group cannot be renamed. The types
`char`, `vec4`, `ofShortColor` and `ofFloatColor` and `ofReadOnlyParameter` are missing.

Run `ofJsRuntime -f ofJsRuntime/tests/parameter.js` and look for `PARAMETER PASS`. The test logs
expected errors from failing and endless listeners.

## Panels

The `baseGui`, `guiGroup`, `panel` and `gui` modules read the headers of ofxGui and generate
`ofx.BaseGui`, `ofx.GuiGroup`, `ofx.Panel` and functions such as `ofx.guiSetDefaultWidth()`. They
are compiled if the app lists ofxGui in `addons.make`, as `ofJsRuntime` does.

```js
const radius = new of.Parameter("radius", 20, 1, 100);
const settings = new of.ParameterGroup("settings", radius, new of.Parameter("reset"));
settings.get("reset").addListener(() => settings.reInit());
const panel = new ofx.Panel(settings, "settings.json", 10, 10);

function draw() {
    of.drawCircle(300, 200, radius.get());
    panel.draw();
}
```

`add()` takes parameters and groups, and chooses the control by the type of the value.
`addLabel()`, `addInputField()` and `addColorPicker()` choose another. As in C++, a panel made
from a group shares it, so `panel.add()` also adds to the group. Parameters added to the group
later do not appear in the panel. Numbers without limits get a slider from 0 to 1, and whole
numbers without limits an input field. Sliders have the precision of 32-bit numbers.

`getControl()` returns a new object for a control, or null. It keeps the whole panel alive. Colors
set on a panel do not apply to its controls. Set them on each control, or use
`ofx.guiSetFillColor()` and others before creating the panel. A hot reload resets these.

Panels react while they are drawn in every frame. They handle the mouse before the sketch, whose
`mousePressed()` and others are not called for events on a panel. Draw them with the depth test
disabled.

The icons in the header call `saveToFile()` and `loadFromFile()`. The default file is
`settings.json` in the data folder, not `settings.xml` as in C++. Files have the same format as in
C++. XML files cannot restore rectangles.

`guiAccess.h` works around native problems:

- `getIntSlider()` and others added a new control for a missing name. Use `getControl()`.
- Creating a panel cut the link between a group and the groups inside it, so that listeners of the
  outer group missed changes.
- Destroying a panel while it handles the mouse was undefined. Its removal now waits until the listeners have returned.
- The sliders of a color named "g", "b" or "a" changed the wrong channel. A warning remains.
- `clear()` forgot the name of the panel, and a second `minimize()` the header colors of a color.
- A font that failed to load was used anyway, and some files crashed. `ofx.guiSetFont()` returns
  false. With OpenGL 2.1, it throws an error if panels exist, because drawing them would crash.

`clear()` and `setup()` release the old controls together with the panel. To rebuild a panel
often, create a new one. `add()` throws an error in listeners. Sliders of `ofxGui` cannot be
created without a parameter.

Run `ofJsRuntime -f ofJsRuntime/tests/gui.js` and look for `GUI PASS`. The test logs expected
errors. It does not simulate the mouse.

## XML

`of.Xml` is a document or a node in it, and `of.XmlAttribute` an attribute. Functions that find
nothing return null instead of an empty object. Lists and `find()` return arrays, in the order
of the document.

```js
const xml = new of.Xml();
if (xml.load("settings.xml")) {
    const size = xml.findFirst("settings/size")?.getIntValue() ?? 20;
    for (const point of xml.find("//point")) console.log(point.getAttribute("x")?.getFloatValue());
}
const settings = xml.getChild("settings") ?? xml.appendChild("settings");
(settings.getChild("size") ?? settings.appendChild("size")).set(30).setAttribute("unit", "px");
xml.save("settings.xml");
```

`appendChild()` returns the new node, and `setAttribute()` the attribute. Adding a node of any
document adds a copy of it, and adding a document a copy of its root element. Several objects can
refer to the same node, but `===` does not compare the nodes. As in C++, `load()`, `parse()` and
`clear()` replace the document of this object only. Other objects keep the old document. Loading
drops comments and values that consist only of spaces. `getFloatValue()` has the precision of
`getDoubleValue()`. Booleans become 1 and 0.

`of.serialize(xml, group)` and `of.deserialize(xml, group)` store the values of parameters, in
the format of C++ and `ofxGui`. Unlike in C++, this includes rectangles.

`xmlAccess.h` uses pugixml directly, because of problems in `ofXml`:

- Nodes and attributes were dangling pointers after their removal, also those inside a removed node. Using them now throws an error.
- `toString()` and `save()` did nothing for nodes inside a document.
- `setName()` on the root element added a second one.
- `set()` did nothing if the node started with another element or was a document. It now throws an error for documents.
- Names with spaces and other invalid characters created files that cannot be loaded. They now throw an error, and so do second attributes with the same name.
- Invalid XPath expressions returned nothing. They now throw an error, and so do paths that select attributes.

Run `ofJsRuntime -f ofJsRuntime/tests/xml.js` and look for `XML PASS`. The test logs expected errors.

## HTTP requests

The `urlLoader` module reads `ofURLFileLoader.h`. Its functions are written by hand in
`url_loader.py` and `urlAccess.h`.

```js
of.loadURLAsync("https://example.com/data.json", response => {
    if (response.ok) console.log(response.json());
    else console.error(response.status, response.error);
});
of.saveURLAsync("https://example.com/image.jpg", "image.jpg", response => console.log(response.ok));
of.loadURLAsync({
    url: "https://example.com/api", method: "POST",
    contentType: "application/json", body: JSON.stringify({ a: 1 }),
    headers: { "X-Key": "value" }, timeoutSeconds: 5, progress: p => console.log(p),
}, response => {});
```

A response has `ok`, `status`, `error`, `request`, `id`, `data` (bytes), `text()` and `json()`.
`error` also contains HTTP errors such as `HTTP status 404`. Status -1 means that there was no
response. Response headers are not available. `of.loadURL()` and `of.saveURLTo()` do the same,
but stop the sketch until the response arrives.

Callbacks run on the main thread before `update()`. As in C++, a function named `urlResponse()`
gets every response in the background. The functions also return a promise, so
`const response = await of.loadURLAsync(url)` works in `async` functions. It is never rejected,
check `response.ok` instead. Its `id` is the number that C++ returns. Up to six requests run at the same time. A hot reload drops all
requests. `of.removeURLRequest()` and `of.removeAllURLRequests()` ignore the responses, but
cannot stop transfers that have started. Functions that await them do not continue. Requests end after 30 seconds, and saving a file after
600, unless `timeoutSeconds` says otherwise.

Saving keeps the data in memory and replaces an existing file only after a successful response.
It creates missing folders. Only `http` and `https` addresses are allowed. Scripts can send data
to any server that the computer can reach.

`urlAccess.h` calls `ofURLFileLoader::handleRequest()` on its own threads, because of native problems:

- The background loader repeated failed requests forever, without a pause, and reported each attempt.
- It ran one request at a time, without a time limit. One slow server stopped all others, and closing the application waited for it.
- A blocking request in a callback stopped the application forever.
- Error pages and incomplete transfers replaced files.
- `ofStopURLLoader()` could not be undone, so it is not available.
- The body of `PUT` requests, and of `POST` requests over 1 MB, was freed before it was sent, which crashed. This cannot be avoided here, so these requests throw an error.

Run `python3 ofJsRuntime/tests/url_loader.py /path/to/ofJsRuntime` and look for `URL LOADER PASS`.
It starts a local server and needs no internet connection.

## Promises

`Context` in `ownership.h` continues promises after each call from C++ to JavaScript, such as
`draw()` or an event. CHOC does not do this. If JavaScript calls a C++ function that calls
JavaScript again, promises wait until the outer call has ended. Rejected promises that nothing
handles are logged with their stack.

```js
async function setup() {
    const response = await of.loadURLAsync("https://example.com/image.jpg");
    if (response.ok) image.load(response.data);
}
```

`update()` and `draw()` run while `setup()` waits. Code after `await` may run outside of `draw()`,
so prepare data there and draw it in `draw()`. `await` does not work outside of functions, also
not in modules. A hot reload drops functions that wait.

Run `ofJsRuntime -f ofJsRuntime/tests/promise.js` and look for `PROMISE PASS`. The test logs three
expected errors.

## Timers

`timers.h` adds `setTimeout()`, `setInterval()`, `clearTimeout()`, `clearInterval()` and
`of.sleep()`, written by hand.

```js
const blink = setInterval(() => { visible = !visible; }, 500);
setTimeout(() => clearInterval(blink), 5000);

async function mousePressed() {
    message = "wait";
    await of.sleep(1000);
    message = "done";
}
```

Times are in milliseconds. Timers run in the main thread before `update()`, in the first frame
after their time. An interval runs at most once per frame, and skips what a slow frame has missed.
Timers use real time, also after `of.resetElapsedTimeCounter()`. A hot reload stops all timers.

Packages also find `performance.now()` and `queueMicrotask()`.

Run `ofJsRuntime -f ofJsRuntime/tests/timers.js` and look for `TIMERS PASS`. The test logs one
expected error.

## Dialogs

`dialogAccess.h` adds `of.dialogs`, written by hand on top of `ofxChoc::Dialogs`, which uses
[tiny file dialogs](https://sourceforge.net/projects/tinyfiledialogs/).

```js
async function keyPressed() {
    const file = await of.dialogs.openFile({ title: "Choose an image", filters: ["png", "jpg"] });
    if (file) image.load(file);
}
```

`openFile()`, `openFiles()`, `saveFile()`, `openFolder()`, `pickColor()` and `prompt()` give `null`
if the user cancels. `confirm()` gives `true` or `false`. The sketch continues while a dialog is
open. Only one is open at a time, others wait. A hot reload drops the waiting ones and ignores the
answer of the open one.

- Linux needs `zenity` or `kdialog`. Without a program for dialogs, or without a desktop, the
  runtime logs an error and answers like a cancelled dialog.
- Dialogs of macOS and Linux are other processes. They stay open if the application quits.
- The library writes texts into command lines. Therefore quotes in texts appear as typographic
  ones, on Linux also `$` and `\` as wide characters. Titles are limited to 120 bytes, default texts
  to 300.
- If the default folder is missing, longer than 280 bytes or contains such characters, the dialog
  starts in the next usable folder above it.
- `openFiles()` cannot give files with `|` in their path.

Run `python3 ofJsRuntime/tests/dialogs.py /path/to/ofJsRuntime` on macOS or Linux. It replaces the
programs for dialogs, so nothing appears except for the window of the runtime.

## Modules

Sketches can import other JavaScript files:

```js
import { Particle } from "./particle.js";
const { extra } = await import("./extra.js"); // in an async function
```

Paths start with `./`, `../` or `/`, and `.js` may be left out. See below for
packages.
Files run in the order of the imports, and each only once. `import.meta.filename` and
`import.meta.dirname` contain the place of a file. `__dirname` is the folder of the sketch.

A sketch is a module if a line starts with `import` or `export`, and it does not run as a script.
The functions of a module are not global, so `JsRuntime` adds the callbacks of the sketch, such as
`draw()`, to the global object. Callbacks in imported files do not count, unless the sketch
imports them. `useState()` works in all files.

`modules.h` finds and reads the files. With `--watch`, `ofJsRuntime` checks ten times per second
whether one of them has changed, and also notices missing files that appear.

Run `ofJsRuntime -f ofJsRuntime/tests/modules.js` and look for `MODULES PASS`, and
`python3 ofJsRuntime/tests/module_reload.py /path/to/ofJsRuntime` for `MODULE RELOAD PASS`.

### Modules from the web

Imports can be web addresses, which also gives access to many npm packages:

```js
import { createNoise2D } from "https://esm.sh/simplex-noise@4.0.3";
```

`webModules.h` downloads each module once, together with everything it imports, and keeps it for
later starts without internet. The files are in `~/Library/Caches/ofxChoc/modules` on macOS,
`%LOCALAPPDATA%\ofxChoc\modules` on Windows and `~/.cache/ofxChoc/modules` on Linux, or in the
folder in the environment variable `OFXCHOC_MODULES`. `ofJsRuntime --reload` downloads the modules
of a sketch again, and `JsRuntime::reloadWebModules()` does so in other apps. A module that does
not compile is not kept.

Downloaded code has the same rights as the sketch: it can read and write files and use the network.
Import only packages that you trust, with their full version. Addresses have to start with `https://`,
except on `localhost`.

- The sketch stands still during downloads. A server that does not answer stops it for 30 seconds.
- The bundled QuickJS needs ES2020 code and has no `BigInt`, WebAssembly or browser and Node
  functions. Packages that use them do not work. For esm.sh the runtime adds `target=es2020`.
- Redirects are followed, but relative imports in the module then start from the old address. Use
  the final address on servers that redirect, such as unpkg.com.
- `import.meta.url` contains the address of a module.

Run `python3 ofJsRuntime/tests/web_modules.py /path/to/ofJsRuntime` and look for `WEB MODULES PASS`.

### Packages and TypeScript

Packages in `node_modules` and `.ts` files need esbuild. `bundler.h` looks for it in
`node_modules/.bin` next to the sketch and in the folders above, and then in `PATH`. The runtime
does not install anything.

Before a sketch runs, `modules.h` searches its files for `.ts` files and imports without a path.

- If there are none, the sketch runs as described above.
- If there are some, esbuild turns the sketch and all it imports into one ES2020 module. Imports from
  web addresses remain, and the runtime loads them.
- If esbuild is missing, a `.ts` sketch fails, and other sketches fail when they reach such an import.
  The error contains the `npm install` command. A comment that looks like an import does no harm.

Error messages contain the original files and lines, which come from the source map. With `--watch`,
the runtime also loads the sketch again after `npm install`. It does not watch files in `node_modules`.

- esbuild removes types without checking them.
- `import.meta.filename` and `import.meta.dirname` contain the place of the sketch in all files.
- `error.stack` contains lines of the bundle. Only messages in the log are translated.
- Packages for Node, for the DOM or with `BigInt`, such as zod 4, do not work.

Run `python3 ofJsRuntime/tests/bundler.py /path/to/ofJsRuntime /path/to/esbuild` and look for
`BUNDLER PASS`. Without the second path, it only tests sketches without esbuild.

## Object ownership

`emitters/objects.py` emits classes whose native objects live in an
`ObjectStore`. Each wrapper holds a token from `_ofxChoc_own()`, defined in
`ownership.h`. When the wrapper becomes unreachable, the token's finalizer
removes the native object. Temporaries are released at once, and `destroy()`
releases an object early. To add a class, define its policy, add its store to
`Registry` and handle its kind in `Registry::release()`. Classes with direct functions need
neither a token nor `Registry::release()`, because their native base class removes the object. A module with `BASE` emits a
subclass and shares the store and token of its base class. `BASE_KEY`, `BASE_OBJECT` and
`BASE_TS` name base classes that do not derive from `of.Node`.

For bulk data, `Registry::access()` exposes native memory by kind.
`_ofxChoc_read()` and `_ofxChoc_write()` copy it to and from an `ArrayBuffer`.
