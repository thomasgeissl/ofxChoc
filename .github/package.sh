#!/usr/bin/env bash
# Packs ofJsRuntime with its chocons: package.sh <folder of openFrameworks> <linux64|osx|msys2> <file.zip>
set -euo pipefail
ADDON="$(cd "$1" && pwd)/addons/ofxChoc"
BIN="$ADDON/ofJsRuntime/bin"
MIDI="$ADDON/../ofxMidi"
OUTPUT="$(cd "$(dirname "$3")" && pwd)/$(basename "$3")"
FOLDER=$(mktemp -d)
cd "$FOLDER"

# Copies all chocons with this extension, and the licenses that have to come with them.
chocons() {
    mkdir -p "$2/chocons" "$2/licenses"
    local source
    for source in "$ADDON"/chocons/ofx*; do
        cp "$source/$(basename "$source")Bindings.$1" "$2/chocons/"
    done
    cp "$MIDI/LICENSE.txt" "$2/licenses/ofxMidi.txt"
    sed '/^\*\/$/q' "$MIDI/libs/rtmidi/RtMidi.h" > "$2/licenses/RtMidi.txt"
}

case $2 in
linux64)
    cp "$BIN/ofJsRuntime" .
    chocons so data
    zip -qr "$OUTPUT" .
    ;;
osx)
    ditto "$BIN/ofJsRuntime.app" ofJsRuntime.app
    chocons dylib ofJsRuntime.app/Contents/Resources/data
    # Without a new signature macOS calls the downloaded app damaged. This one has no developer certificate.
    codesign --force --sign - ofJsRuntime.app/Contents/Resources/data/chocons/*.dylib
    codesign --force --sign - ofJsRuntime.app
    codesign --verify --deep --strict ofJsRuntime.app
    # Without extended attributes, other tools than ditto would unpack them as files that break the signature.
    ditto -c -k --norsrc --noextattr --keepParent ofJsRuntime.app "$OUTPUT"
    ;;
msys2)
    # The same folders as in MSYS2, because its curl searches ../etc/ssl/certs from the folder of its library.
    mkdir -p bin etc/ssl/certs
    cp -L "$MINGW_PREFIX/etc/ssl/certs/ca-bundle.crt" etc/ssl/certs/
    cd bin
    cp "$BIN/ofJsRuntime.exe" .
    chocons dll data
    find "$BIN" -maxdepth 1 -name '*.dll' -exec cp {} . \;
    # Libraries of MSYS2 that the app and the chocons use. Lines look like: name.dll => C:\msys64\ucrt64\bin\name.dll (0x0)
    ntldd --recursive ofJsRuntime.exe data/chocons/*.dll | tr -d '\r' | sed -n 's/.*=> \(.*\) (0x.*/\1/p' | while read -r library; do
        library=$(cygpath -u "$library")
        case $library in "$MINGW_PREFIX"/*) cp -n "$library" . ;; esac
    done
    cd ..
    zip -qr "$OUTPUT" .
    ;;
*)
    echo "Unknown platform: $2" >&2
    exit 1
    ;;
esac
ls -l "$OUTPUT"
