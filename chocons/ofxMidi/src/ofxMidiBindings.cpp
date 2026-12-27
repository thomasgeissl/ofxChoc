// ofxMidi chocon: ofx.midi.In and ofx.midi.Out for ofJsRuntime. Build it with ../Makefile.
// Needs the addon https://github.com/danomatika/ofxMidi by Dan Wilcox.

#include "ofxMidi.h"
#include "ofLog.h"
#include "chocon.h"
#include "choconStore.h"

#include <string>
#include <vector>

OFXCHOC_CHOCON

namespace {

using choc::javascript::ArgumentList;
using choc::value::Value;

ofxChoc::ChoconStore<ofxMidiIn> inputs { "In" };
ofxChoc::ChoconStore<ofxMidiOut> outputs { "Out" };

std::string text(ArgumentList args, size_t i) { return args.get<std::string>(i, {}); }
int number(ArgumentList args, size_t i) { return args.get<int>(i, 0); }

std::vector<std::string> ports(ofxMidiIn& in) { return in.getInPortList(); }
std::vector<std::string> ports(ofxMidiOut& out) { return out.getOutPortList(); }

Value portList(const std::vector<std::string>& names) {
    auto result = choc::value::createEmptyArray();
    for (const auto& name : names) result.addArrayElement(name);
    return result;
}

/// Opens a port by number, by name, or by a part of the name. ofxMidi would report success for numbers that do not exist.
template <typename Port>
bool openPort(Port& port, const std::string& name, int index) {
    const auto names = ports(port);
    if (!name.empty()) {
        index = -1;
        for (size_t i = 0; i < names.size() && index < 0; ++i) if (names[i] == name) index = int(i);
        for (size_t i = 0; i < names.size() && index < 0; ++i) if (names[i].find(name) != std::string::npos) index = int(i);
    }
    if (index >= 0 && index < int(names.size())) return port.openPort((unsigned int)index);
    port.closePort();
    ofLogError("ofx.midi") << "No MIDI port " << (name.empty() ? std::to_string(index) : "\"" + name + "\"") << ", there are " << names.size();
    return false;
}

template <typename Port>
bool openVirtualPort(Port& port, const std::string& name) {
#if defined(TARGET_WIN32)
    port.closePort();
    ofLogError("ofx.midi") << "Windows has no virtual MIDI ports";
    return false;
#else
    return port.openVirtualPort(name);
#endif
}

template <typename Port>
void registerPort(choc::javascript::Context& ctx, const std::string& prefix, ofxChoc::ChoconStore<Port>& store) {
    ctx.registerFunction(prefix + "create", [&store](ArgumentList) { return Value(store.add()); });
    ctx.registerFunction(prefix + "destroy", [&store](ArgumentList a) { store.items.erase(a.get<int>(0, -1)); return Value(); });
    ctx.registerFunction(prefix + "getPortList", [&store](ArgumentList a) { return portList(ports(store.get(a))); });
    ctx.registerFunction(prefix + "openPort", [&store](ArgumentList a) { return Value(openPort(store.get(a), text(a, 1), number(a, 2))); });
    ctx.registerFunction(prefix + "openVirtualPort", [&store](ArgumentList a) { return Value(openVirtualPort(store.get(a), text(a, 1))); });
    ctx.registerFunction(prefix + "closePort", [&store](ArgumentList a) { store.get(a).closePort(); return Value(); });
    ctx.registerFunction(prefix + "getPort", [&store](ArgumentList a) { return Value(store.get(a).getPort()); });
    ctx.registerFunction(prefix + "getName", [&store](ArgumentList a) { return choc::value::createString(store.get(a).getName()); });
    ctx.registerFunction(prefix + "isOpen", [&store](ArgumentList a) { return Value(store.get(a).isOpen()); });
    ctx.registerFunction(prefix + "isVirtual", [&store](ArgumentList a) { return Value(store.get(a).isVirtual()); });
}

const char* const classes = R"js(
if (typeof ofx === "undefined") globalThis.ofx = {};
ofx.midi = (() => {
    const inRange = (v, first, last) => Number.isInteger(v) && v >= first && v <= last;
    const invalid = name => { throw new TypeError("Invalid arguments for " + name); };
    const isText = s => typeof s === "string" && s !== "" && !s.includes("\0");
    const status = Object.freeze({
        NOTE_OFF: 0x80, NOTE_ON: 0x90, POLY_AFTERTOUCH: 0xA0, CONTROL_CHANGE: 0xB0, PROGRAM_CHANGE: 0xC0, AFTERTOUCH: 0xD0, PITCH_BEND: 0xE0,
        SYSEX: 0xF0, TIME_CODE: 0xF1, SONG_POS_POINTER: 0xF2, SONG_SELECT: 0xF3, TUNE_REQUEST: 0xF6, SYSEX_END: 0xF7, TIME_CLOCK: 0xF8,
        START: 0xFA, CONTINUE: 0xFB, STOP: 0xFC, ACTIVE_SENSING: 0xFE, SYSTEM_RESET: 0xFF
    });

    // Whether these bytes are one complete message.
    const isMessage = bytes => {
        const [first] = bytes, last = bytes.length - 1;
        if (!inRange(first, 0x80, 0xFF)) return false;
        if (first === status.SYSEX) return last > 0 && bytes[last] === status.SYSEX_END && bytes.every((b, i) => i === 0 || i === last || inRange(b, 0, 127));
        const sizes = { 0x80: 3, 0x90: 3, 0xA0: 3, 0xB0: 3, 0xC0: 2, 0xD0: 2, 0xE0: 3, 0xF1: 2, 0xF2: 3, 0xF3: 2, 0xF6: 1, 0xF8: 1, 0xFA: 1, 0xFB: 1, 0xFC: 1, 0xFE: 1, 0xFF: 1 };
        return bytes.length === sizes[first < 0xF0 ? first & 0xF0 : first] && bytes.every((b, i) => i === 0 || inRange(b, 0, 127));
    };

    const portClass = (name, native, kind) => class {
        #id = native.create();
        #owner = _ofxChoc_own(kind, this.#id);
        constructor(...a) { if (a.length) this.openPort(...a); }
        get _id() { return this.#id; }
        getPortList() { return native.getPortList(this.#id); }
        openPort(port = 0) {
            if (!isText(port) && !inRange(port, 0, 65535)) invalid(name + ".openPort");
            return typeof port === "string" ? native.openPort(this.#id, port, 0) : native.openPort(this.#id, "", port);
        }
        openVirtualPort(portName = "ofJsRuntime") {
            if (!isText(portName)) invalid(name + ".openVirtualPort");
            return native.openVirtualPort(this.#id, portName);
        }
        closePort() { native.closePort(this.#id); }
        getPort() { return native.getPort(this.#id); }
        getName() { return native.getName(this.#id); }
        isOpen() { return native.isOpen(this.#id); }
        isVirtual() { return native.isVirtual(this.#id); }
        destroy() { native.destroy(this.#id); }
    };
    const functions = prefix => Object.fromEntries(["create", "destroy", "getPortList", "openPort", "openVirtualPort", "closePort",
        "getPort", "getName", "isOpen", "isVirtual"].map(name => [name, globalThis[prefix + name]]));

    class In extends portClass("In", functions("_ofxMidi_In_"), "midi.in") {
        ignoreTypes(sysex = true, timing = true, sense = true) {
            if (![sysex, timing, sense].every(v => typeof v === "boolean")) invalid("In.ignoreTypes");
            _ofxMidi_In_ignoreTypes(this._id, sysex, timing, sense);
        }
        hasWaitingMessages() { return _ofxMidi_In_hasWaitingMessages(this._id); }
        getNextMessage() { return _ofxMidi_In_getNextMessage(this._id) ?? null; }
    }

    class Out extends portClass("Out", functions("_ofxMidi_Out_"), "midi.out") {
        #send(name, kind, channel, ...values) {
            if (!inRange(channel, 1, 16) || !values.every(v => inRange(v, 0, 127))) invalid("Out." + name);
            return _ofxMidi_Out_send(this._id, [kind + channel - 1, ...values]);
        }
        sendNoteOn(channel, pitch, velocity = 64) { return this.#send("sendNoteOn", status.NOTE_ON, channel, pitch, velocity); }
        sendNoteOff(channel, pitch, velocity = 64) { return this.#send("sendNoteOff", status.NOTE_OFF, channel, pitch, velocity); }
        sendControlChange(channel, control, value) { return this.#send("sendControlChange", status.CONTROL_CHANGE, channel, control, value); }
        sendProgramChange(channel, value) { return this.#send("sendProgramChange", status.PROGRAM_CHANGE, channel, value); }
        sendPitchBend(channel, value) {
            if (!inRange(value, 0, 16383)) invalid("Out.sendPitchBend");
            return this.#send("sendPitchBend", status.PITCH_BEND, channel, value & 127, value >> 7);
        }
        sendAftertouch(channel, value) { return this.#send("sendAftertouch", status.AFTERTOUCH, channel, value); }
        sendPolyAftertouch(channel, pitch, value) { return this.#send("sendPolyAftertouch", status.POLY_AFTERTOUCH, channel, pitch, value); }
        sendBytes(bytes) {
            if (!(Array.isArray(bytes) || bytes instanceof Uint8Array) || !isMessage(bytes)) invalid("Out.sendBytes");
            return _ofxMidi_Out_send(this._id, [...bytes]);
        }
    }

    return { In, Out, ...status };
})();
)js";

} // namespace

// Called at the start and after each reload.
extern "C" void ofxChoc_registerChocon(choc::javascript::Context& ctx) {
    registerPort(ctx, "_ofxMidi_In_", inputs);
    registerPort(ctx, "_ofxMidi_Out_", outputs);
    ctx.registerFunction("_ofxMidi_In_ignoreTypes", [](ArgumentList a) {
        inputs.get(a).ignoreTypes(a.get<bool>(1, true), a.get<bool>(2, true), a.get<bool>(3, true));
        return Value();
    });
    ctx.registerFunction("_ofxMidi_In_hasWaitingMessages", [](ArgumentList a) { return Value(inputs.get(a).hasWaitingMessages()); });
    ctx.registerFunction("_ofxMidi_In_getNextMessage", [](ArgumentList a) -> Value {
        ofxMidiMessage m;
        if (!inputs.get(a).getNextMessage(m)) return {};
        auto bytes = choc::value::createEmptyArray();
        for (const auto byte : m.bytes) bytes.addArrayElement(int32_t(byte));
        return choc::value::createObject("", "status", int32_t(m.status), "channel", int32_t(m.channel), "pitch", int32_t(m.pitch),
                                         "velocity", int32_t(m.velocity), "control", int32_t(m.control), "value", int32_t(m.value),
                                         "bytes", bytes, "deltatime", m.deltatime, "port", int32_t(m.portNum), "portName", m.portName);
    });
    // The bytes of one message
    ctx.registerFunction("_ofxMidi_Out_send", [](ArgumentList a) {
        auto& out = outputs.get(a);
        if (!out.isOpen()) return Value(false);
        std::vector<unsigned char> bytes;
        for (const auto& byte : *a[1]) bytes.push_back((unsigned char)byte.getWithDefault<int>(0));
        out.sendMidiBytes(bytes);
        return Value(true);
    });
    ctx.run(classes);
}

// Called before a reload.
extern "C" void ofxChoc_clearChocon() {
    inputs.items.clear();
    outputs.items.clear();
}

// Called when JavaScript drops the last reference to a token of _ofxChoc_own().
extern "C" void ofxChoc_releaseObject(const char* kind, int id) {
    if (kind == std::string("midi.in")) inputs.items.erase(id);
    if (kind == std::string("midi.out")) outputs.items.erase(id);
}
