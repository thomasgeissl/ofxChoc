#!/usr/bin/env bash
# Builds all examples, ofJsRuntime and the chocons. Shows errors as annotations of the workflow run,
# because the output of make is long. Run it with the folder of openFrameworks.
OF_ROOT=$(cd "$1" && pwd)
ADDON="$OF_ROOT/addons/ofxChoc"
JOBS=$(nproc 2>/dev/null || sysctl -n hw.logicalcpu)
LOG=$(mktemp)
FAILED=()
LIMIT=${BUILD_LIMIT:-900} # seconds for each build

build() {
    local name=$1
    shift
    local start=$SECONDS
    echo "::group::Building $name"
    # In its own process group, so that it can be stopped with all compilers
    set -m
    ("$@" 2>&1 | tee "$LOG"; exit "${PIPESTATUS[0]}") &
    local pid=$!
    set +m
    while kill -0 $pid 2>/dev/null; do
        if [ $((SECONDS - start)) -ge "$LIMIT" ]; then
            local running
            # The name of the source file is at the end of the long command.
            running=$({ ps -A -o pgid=,etime=,time=,command= 2>/dev/null || ps; } | awk -v group=$pid '$1 == group' \
                | sed -E 's/^(.{100}).*(.{100})$/\1 ... \2/' | head -20 | awk '{printf "%s%%0A", $0}')
            echo "::error title=$name was stopped after $LIMIT seconds::$running"
            kill -- -$pid
            break
        fi
        sleep 1
    done
    wait $pid
    local result=$?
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
for folder in "$ADDON"/chocons/ofx*; do
    build "chocons/$(basename "$folder")" make -C "$folder" OF_ROOT="$OF_ROOT"
done

if [ ${#FAILED[@]} -ne 0 ]; then
    printf 'Failed: %s\n' "${FAILED[@]}"
    exit 1
fi
