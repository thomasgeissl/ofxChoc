# ofxChoc

Bundled [CHOC 1.0.1 at `80dac82`](https://github.com/Tracktion/choc/commit/80dac825ed75fc0d44dfe5cf79439f7b5344cbb4).

## Description
* this is a work in progress, currently more a proof of concept, still bugs and not yet stable
* this addon comes with the following features
    * webview
    * webserver
    * oF js runtime (wip)
    * chocons — dynamic plugin libraries for extra JS bindings (e.g. ofxOsc)
    * filewatcher
    * non-blocking file and message dialogs
    * ... more to come

## Usage
* requires openFrameworks 0.12.2 (currently 0.12.2-RC1) and C++20 or newer
* cd path/to/openFrameworks/addons
* git clone https://github.com/thomasgeissl/ofxChoc
* on linux: `sudo apt install libwebkit2gtk-4.1-dev` (4.0 on older distros: `libwebkit2gtk-4.0-dev`)
* on windows: use the UCRT64 shell of [MSYS2](https://www.msys2.org), and run `scripts/msys2/install_dependencies.sh` of openFrameworks once. Visual Studio is not tested.
* cd ofxChoc/example-webview
* make -j8 && make run

## Examples
This addon comes with a couple of example
* example-embedded-webview (macOS, Windows, Linux X11) embeds HTML controls in the openFrameworks window alongside native drawing.
* example-webview: simple webview, html source set at runtime, no webserver
* example-webserver_webview: webview and webserver
* example-webview_dialogs: webview and native dialogs
* example-filewatcher: reloads a file and a folder when they change
* ofJsRuntime: oF app that executes JavaScript code, it comes with a couple of oF bindings (wip)
* chocons: dynamic binding libraries for ofxOsc, ofxNetwork and ofxMidi (used by `examples-js/chocons/`)
* example-custombindings: minimal example showing how to call a JS function from C++ and expose a C++ member function to JS
* choc: basic usage of choc webview, without openframeworks to debug a bug on linux

## Watching files

```cpp
ofxChoc::FileWatcher watcher;

void ofApp::setup() {
    watcher.watch("logo.png", [this](const ofxChoc::FileChange &change) {
        logo.load(change.path);
    });
    watcher.watch("shaders"); // all files in this folder and its subfolders
    ofAddListener(watcher.changed, this, &ofApp::fileChanged);
}

void ofApp::fileChanged(ofxChoc::FileChange &change) {
    if (change.type != ofxChoc::FileChange::Removed) ofLogNotice() << change.path;
}
```

Relative paths start in the data folder, `change.path` is absolute. Callbacks and the event run on the main thread before `update()`, so they can load textures. Saving a file is one change, `Created`, `Modified` or `Removed`, and renaming is a removed and a created file. `unwatch(path)` and `clear()` stop watching. Changes arrive once the file stays the same for about 50 ms.

On macOS, CHOC crashes when a file whose name is not ASCII, such as `ü.txt`, appears in a watched folder. If there is already one when `watch()` is called, or in its path, the watcher checks the files four times per second without CHOC.

To test it, run `make && make RunRelease` in `tests/fileWatcher` and look for `FILE WATCHER PASS`.

## Dialogs

```cpp
ofxChoc::Dialogs dialogs;

void ofApp::keyPressed(int key) {
    dialogs.openFile({"Choose an image", "", {"png", "jpg"}}, [this](const auto &path) {
        if (path) image.load(*path);
    });
}
```

The application continues while a dialog is open. Callbacks run on the main thread before `update()`, without a value if the user cancels. Also `openFiles()`, `saveFile()`, `openFolder()`, `pickColor()`, `message()`, `confirm()` and `prompt()`. Linux needs `zenity` or `kdialog`.

Scripts use `await of.dialogs.openFile()`, see `examples-js/dialogs.js`. Limits are in [tools/bindings/README.md](tools/bindings/README.md#dialogs).

## JS Runtime

The JS runtime embeds [QuickJS](https://bellard.org/quickjs/) via choc and exposes openFrameworks as a `of.*` API to JavaScript. Scripts are hot-reloadable and can drive the full oF render loop.

### Releases
Pushing a tag builds `ofJsRuntime` with its chocons for macOS (Apple silicon), Linux and Windows, tests the packages and uploads them to a release on GitHub:

```bash
git tag 0.1.0
git push origin 0.1.0
```

* macOS: the app has no developer certificate. After the first try to open it, allow it in System Settings, Privacy & Security.
* Linux: needs the libraries of Ubuntu 24.04 that openFrameworks uses, and `libwebkit2gtk-4.1-0`.
* Windows: unpack the whole folder and start `bin/ofJsRuntime.exe`. The other files are libraries, and certificates for HTTPS.

### Built-in `of.*` bindings
A subset of the oF API is available out of the box, e.g. `of.getWidth()`, `of.background()`, `of.drawCircle()`, `new of.Fbo()`, `new of.Shader()`, `new of.Vec2()`. See `src/ofBindings/` for the full list.

Apps with ofxGui in `addons.make`, such as `ofJsRuntime`, also get panels (`new ofx.Panel()`), see `examples-js/gui.js`.

`examples-js/` includes an `of.d.ts` type definitions file and a `jsconfig.json` — open the folder in VS Code to get autocompletion for the `of.*` API.

### Custom bindings
Expose any C++ free function with automatic type marshalling:
```cpp
bindFn(context, "jsName", &myCppFunction);
```
Expose a member function by passing the object pointer:
```cpp
bindFn(context, "jsName", this, &MyClass::myMethod);
```
See `example-custombindings` for a minimal working example.

### Chocons (plugin system)

Chocons are shared libraries (`.dylib` / `.so` / `.dll`) that extend the JS runtime at load time — without recompiling `ofJsRuntime`. They wrap oF addons (or any C++ you need) and expose a JS API under the **`ofx.*`** namespace (built-in bindings stay on **`of.*`**).

When you run a script with `-f path/to/script.js`, the runtime loads every chocon from:

1. `<scriptDir>/chocons/` (next to your script)
2. `chocons/` in each folder above the script, so that several projects can share them
3. `data/chocons/` (on macOS also inside the app bundle, as in releases)

The nearest one always wins, also if its file has another name than the one it replaces.

Chocons only load into the version of the runtime that they were built for. Source and build scaffolding live in `chocons/`. These are included:

* **ofxOsc**: `ofx.osc.Sender` and `ofx.osc.Receiver`
* **ofxNetwork**: `ofx.network.TCPClient`, `ofx.network.TCPServer` and `ofx.network.UDP`
* **ofxMidi**: `ofx.midi.In` and `ofx.midi.Out`. To build it, first clone the addon [ofxMidi](https://github.com/danomatika/ofxMidi) by Dan Wilcox into `openFrameworks/addons`. Releases contain it already.

Build a chocon locally:

```bash
cd chocons/ofxOsc
make
```

On Windows, build `ofJsRuntime` first, because chocons link to the library `ofJsRuntime/bin/libofJsRuntime.a` from that build. They only load into an app that is still called `ofJsRuntime.exe`.

Releases contain the chocons — binaries are not committed to git.

See `examples-js/README.md` (Chocons section) for load paths, the APIs, and example scripts.

### Running a script
```bash
cd ofJsRuntime
make -j8 && ./bin/ofJsRuntime -f ../examples-js/follow-mouse.js --watch
```
Pass `--watch` to hot-reload the script on every save, also of files that it imports.
Scripts can import packages from web addresses, see `examples-js/web-import.js`. Pass `--reload` to download them again.

### Starting your own project
```bash
ofJsRuntime --init my-sketch
```
This creates a folder with a sketch, `of.d.ts` and `jsconfig.json`. Open the folder in VS Code to get autocompletion and error checks for the `of.*` API. Existing files are never overwritten. After installing a new version of `ofJsRuntime`, run `ofJsRuntime --types my-sketch` to replace only `of.d.ts`. Without a folder, both commands use the current one.

### TypeScript and npm packages

TypeScript files and packages in `node_modules` need [esbuild](https://esbuild.github.io), which is not included. Install it in the folder of the sketch or a folder above:

```bash
npm install --save-dev esbuild
npm install simplex-noise
ofJsRuntime -f sketch.ts --watch
```

Other sketches, also with several files or packages from web addresses, do not need esbuild. If it is missing, `ofJsRuntime` logs what to install. It does not check types, so run `tsc` for that. See `examples-js/typescript/`.

### Sending a texture to a webview

Call this on the desktop GL thread after drawing into the FBO and calling its `end()` method.

```cpp
_webview.sendTexture("preview", _fbo.getTexture());
```

The call reads back 8-bit pixels and sends a lossless level-1 PNG as Base64.
It returns false if readback or encoding fails. Encoding runs synchronously,
so reduce the preview size or send fewer frames for large textures.

Bind an image to the same name in the embedded page.

```html
<img id="preview" alt="Preview" style="width:100%;height:100%;object-fit:contain">
<script>
  const unbind = window.ofxChoc.bindTexture("preview", document.getElementById("preview"));
  // Call unbind() when removing the image.
</script>
```

For React, see [ChocTexture](example-webserver_webview/bin/data/webview/src/ChocTexture.tsx)
and use `<ChocTexture name="preview" />`. For custom rendering, subscribe to
`window.ofxChoc.addListener("texture:preview", callback)`. The callback receives
`{ data, width, height }` with the raw Base64 string in `data`.

### Embedding a webview

Create an `ofxChoc::WebView` member and call `setupEmbedded` from the app's
`setup()` on the main thread. Choose one window mode per instance.

```cpp
if (panel.setupEmbedded(0, 0, 320, ofGetHeight())) {
    panel.setHTML("<h1>Controls</h1>");
}
```

The view sits above the native drawing and receives input inside its bounds.
Coordinates start at the top left. In `windowResized`, call
`panel.setEmbeddedBounds(0, 0, 320, h)` to keep a full-height sidebar.
Regenerate existing projects to pick up the platform sources.

- macOS uses WKWebView.
- Windows requires the WebView2 Runtime. CHOC includes the loader.
- Linux requires GTK 3, X11 and WebKitGTK 4.1 development packages for CMake.
  On Debian or Ubuntu install `libgtk-3-dev libx11-dev libwebkit2gtk-4.1-dev`.
  Run both GLFW and GTK under X11. For XWayland try
  `GDK_BACKEND=x11 XDG_SESSION_TYPE=x11 ./bin/example-embedded-webview`.
  Native Wayland embedding is unsupported.

Set `OFXCHOC_SMOKE_TEST=1` when launching the example to resize the window,
exercise the sliders and pause button through JavaScript, and exit automatically.
Exit codes are 0 for success, 1 for attachment failure and 2 for timeout.
