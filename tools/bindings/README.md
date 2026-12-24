# Generating ofMath bindings

Run from the ofxChoc root inside an openFrameworks checkout. The generator
requires Python 3.9+ and Clang. It uses the compile flags for ofJsRuntime
from a CMake compilation database. The generated header and declarations
are checked in so normal builds do not run the generator.

For an existing Ninja build that includes ofJsRuntime, configure it with
`-DCMAKE_EXPORT_COMPILE_COMMANDS=ON` and pass its directory to `--build`.
To create a local build from scratch on macOS with the OF libraries installed:

```sh
mkdir -p build/math-project
cat > build/math-project/CMakeLists.txt <<'CMAKE'
cmake_minimum_required(VERSION 3.22)
project(mathBindings LANGUAGES C CXX)
include("${OF_ROOT}/libs/openFrameworksCompiled/project/CMake/openFrameworks.cmake")
of_add_app(ofJsRuntime PROJECT_DIR "${OF_ROOT}/addons/ofxChoc/ofJsRuntime")
CMAKE
cmake -S build/math-project -B build -G Ninja -DOF_ROOT="$(cd ../.. && pwd)" \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
python3 tools/bindings/generate.py --coverage
python3 tools/bindings/generate.py --json build/math.json
python3 tools/bindings/generate.py --check
cmake --build build --target ofJsRuntime
ofJsRuntime/bin/ofJsRuntime.app/Contents/MacOS/ofJsRuntime -f ofJsRuntime/tests/math.js
```

Look for `MATH PASS` in the console, then close the window. The separate
`ofJsRuntime/tests/hot_reload.py` test checks registration across saves.

The AST model deduplicates declarations and definitions by name and signature.
It generates native calls, QuickJS dispatch and the marked portion of
`examples-js/of.d.ts`. C++ supplies defaults for omitted trailing arguments.
The generator retains `of.norm` as an alias of `of.normalize`.

Coverage counts supported signatures, not all possible template instantiations.
Numeric templates use float. Mixed-type min/max and deprecated seed overloads
are excluded. Noise accepts one to four coordinates or an object with x, y,
optional z and optional w. Curve and intersection adapters use 2D points.
Intersection returns an of.Vec2 or null. Seeds are unsigned 32-bit integers.
The nextPow2 adapter accepts integers from zero through 2^30 to avoid signed overflow.
