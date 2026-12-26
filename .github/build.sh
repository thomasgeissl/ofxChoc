#!/usr/bin/env bash
# Builds all examples, ofJsRuntime and the chocons. Shows errors as annotations of the workflow run,
# because the output of make is long. Run it with the folder of openFrameworks.
OF_ROOT=$(cd "$1" && pwd)
ADDON="$OF_ROOT/addons/ofxChoc"
JOBS=$(nproc 2>/dev/null || sysctl -n hw.logicalcpu)
LOG=$(mktemp)
FAILED=()

build() {
    local name=$1
    shift
    local start=$SECONDS
    echo "::group::Building $name"
    "$@" 2>&1 | tee "$LOG"
    local result=${PIPESTATUS[0]}
    echo "::endgroup::"
    if [ "$result" -eq 0 ]; then
        echo "::notice title=$name::built in $((SECONDS - start)) seconds"
        return
    fi
    FAILED+=("$name")
    # %0A is a line break
    local errors
    errors=$(grep -E "error[: ]|undefined reference|cannot find|\*\*\*|No such file" "$LOG" | grep -vE "^[^ ]*(g\+\+|clang\+\+|gcc|clang) " | cut -c1-300 | head -12 | tr -d '\r' | awk '{printf "%s%%0A", $0}')
    echo "::error title=$name does not build::$errors"
}

for folder in "$ADDON"/example-* "$ADDON/ofJsRuntime"; do
    [ -f "$folder/Makefile" ] && build "$(basename "$folder")" make -C "$folder" -j"$JOBS" Release
done
# Needs ofJsRuntime on Windows
build chocons/ofxOsc make -C "$ADDON/chocons/ofxOsc" OF_ROOT="$OF_ROOT"

if [ ${#FAILED[@]} -ne 0 ]; then
    printf 'Failed: %s\n' "${FAILED[@]}"
    exit 1
fi
