// ofxOsc chocon: ofx.osc.Receiver and ofx.osc.Sender for ofJsRuntime. Build it with ../Makefile.

#include "ofxOsc.h"
#include "OscTypes.h"
#include "choc_javascript.h" // only the interface, QuickJS is in the runtime
#include "chocon.h"
#include "memory/choc_Base64.h"

#include <memory>
#include <stdexcept>
#include <string>
#include <unordered_map>

OFXCHOC_CHOCON

namespace {

using choc::javascript::ArgumentList;
using choc::value::Value;

template <typename T>
struct Store {
    const char* name;
    std::unordered_map<int, std::unique_ptr<T>> items;
    int nextId = 0;

    int add() {
        items[nextId] = std::make_unique<T>();
        return nextId++;
    }
    T& get(ArgumentList args) {
        auto it = items.find(args.get<int>(0, -1));
        if (it == items.end()) throw std::runtime_error(std::string(name) + " was destroyed");
        return *it->second;
    }
};

Store<ofxOscReceiver> receivers { "Receiver" };
Store<ofxOscSender> senders { "Sender" };

std::string text(ArgumentList args, size_t i) { return args.get<std::string>(i, {}); }
double number(ArgumentList args, size_t i) { return args.get<double>(i, 0); }

Value blob(const ofBuffer& data) {
    return choc::value::createObject("", "type", "blob", "size", int64_t(data.size()),
                                     "base64", choc::base64::encodeToString(data.getData(), data.size()));
}

Value color(uint32_t rgba) {
    return choc::value::createObject("", "r", int32_t(rgba >> 24), "g", int32_t(rgba >> 16 & 255),
                                     "b", int32_t(rgba >> 8 & 255), "a", int32_t(rgba & 255));
}

Value midi(uint32_t message) {
    auto bytes = choc::value::createEmptyArray();
    for (int shift = 24; shift >= 0; shift -= 8) bytes.addArrayElement(int32_t(message >> shift & 255));
    return bytes;
}

// ofxOsc uses long for 64 bits, which has only 32 with MSYS2 on Windows. It would cut off received values and
// send random ones.
constexpr bool has64Bits = sizeof(osc::int64) == 8;

Value withoutDigits() {
    static bool logged = false;
    if (!logged) ofLogWarning("ofx.osc") << "ofxOsc cannot receive int64 and time values on this system, they are null";
    logged = true;
    return {};
}

/// Milliseconds since 1970 like Date.now(), or 0 for the special time "immediately".
double milliseconds(uint64_t timetag) {
    if (timetag == 1) return 0;
    return (double(timetag >> 32) - 2208988800.0) * 1000 + double(timetag & 0xffffffff) * 1000 / 4294967296.0;
}

Value argument(const ofxOscMessage& m, size_t i) {
    using namespace choc::value;
    switch (m.getArgType(i)) {
        case OFXOSC_TYPE_INT32: return createInt32(m.getArgAsInt32(i));
        case OFXOSC_TYPE_INT64: return has64Bits ? createInt64(m.getArgAsInt64(i)) : withoutDigits();
        case OFXOSC_TYPE_FLOAT: return createFloat64(m.getArgAsFloat(i));
        case OFXOSC_TYPE_DOUBLE: return createFloat64(m.getArgAsDouble(i));
        case OFXOSC_TYPE_STRING: return createString(m.getArgAsString(i));
        case OFXOSC_TYPE_SYMBOL: return createString(m.getArgAsSymbol(i));
        case OFXOSC_TYPE_CHAR: return createString(std::string(1, m.getArgAsChar(i)));
        case OFXOSC_TYPE_TRUE: return createBool(true);
        case OFXOSC_TYPE_FALSE: return createBool(false);
        case OFXOSC_TYPE_BLOB: return blob(m.getArgAsBlob(i));
        case OFXOSC_TYPE_RGBA_COLOR: return color(m.getArgAsRgbaColor(i));
        case OFXOSC_TYPE_MIDI_MESSAGE: return midi(m.getArgAsMidiMessage(i));
        case OFXOSC_TYPE_TIMETAG: return has64Bits ? createFloat64(milliseconds(m.getArgAsTimetag(i))) : withoutDigits();
        default: return {}; // undefined, JavaScript replaces it with null
    }
}

// UDP cannot send more, and ofxOsc would not report it.
void checkSize(const ofxOscMessage& m) {
    const auto padded = [](size_t size) { return (size + 3) / 4 * 4; };
    size_t size = padded(m.getAddress().size() + 1) + padded(m.getNumArgs() + 2);
    for (size_t i = 0; i < m.getNumArgs(); ++i) {
        switch (m.getArgType(i)) {
            case OFXOSC_TYPE_INT32:
            case OFXOSC_TYPE_FLOAT: size += 4; break;
            case OFXOSC_TYPE_INT64:
            case OFXOSC_TYPE_DOUBLE: size += 8; break;
            case OFXOSC_TYPE_STRING: size += padded(m.getArgAsString(i).size() + 1); break;
            case OFXOSC_TYPE_BLOB: size += 4 + padded(m.getArgAsBlob(i).size()); break;
            default: break;
        }
    }
    if (size > 65507)
        throw std::length_error("The OSC message has " + std::to_string(size) + " bytes, but at most 65507 are possible");
}

ofBuffer decode(const std::string& base64) {
    std::string bytes;
    if (!choc::base64::decodeToContainer(bytes, base64)) throw std::invalid_argument("The blob is not valid base64");
    return ofBuffer(bytes.data(), bytes.size());
}

double sendBlob(ofxOscSender& sender, const std::string& address, const ofBuffer& data) {
    ofxOscMessage m(address);
    m.addBlobArg(data);
    checkSize(m);
    return sender.sendMessage(m) ? double(data.size()) : 0;
}

void registerReceiver(choc::javascript::Context& ctx) {
    ctx.registerFunction("_ofxOsc_Receiver_create", [](ArgumentList) { return Value(receivers.add()); });
    ctx.registerFunction("_ofxOsc_Receiver_destroy", [](ArgumentList a) { receivers.items.erase(a.get<int>(0, -1)); return Value(); });
    ctx.registerFunction("_ofxOsc_Receiver_setup", [](ArgumentList a) {
        ofxOscReceiverSettings settings;
        settings.host = text(a, 1);
        settings.port = int(number(a, 2));
        settings.reuse = a.get<bool>(3, true);
        return Value(receivers.get(a).setup(settings));
    });
    ctx.registerFunction("_ofxOsc_Receiver_start", [](ArgumentList a) { return Value(receivers.get(a).start()); });
    ctx.registerFunction("_ofxOsc_Receiver_stop", [](ArgumentList a) { receivers.get(a).stop(); return Value(); });
    ctx.registerFunction("_ofxOsc_Receiver_isListening", [](ArgumentList a) { return Value(receivers.get(a).isListening()); });
    ctx.registerFunction("_ofxOsc_Receiver_getPort", [](ArgumentList a) { return Value(receivers.get(a).getPort()); });
    ctx.registerFunction("_ofxOsc_Receiver_hasWaitingMessages", [](ArgumentList a) { return Value(receivers.get(a).hasWaitingMessages()); });
    ctx.registerFunction("_ofxOsc_Receiver_getNextMessage", [](ArgumentList a) -> Value {
        ofxOscMessage m;
        if (!receivers.get(a).getNextMessage(m)) return {};
        auto args = choc::value::createEmptyArray();
        for (size_t i = 0; i < m.getNumArgs(); ++i) args.addArrayElement(argument(m, i));
        return choc::value::createObject("", "address", m.getAddress(), "remoteHost", m.getRemoteHost(),
                                         "remotePort", int32_t(m.getRemotePort()), "args", args);
    });
}

void registerSender(choc::javascript::Context& ctx) {
    ctx.registerFunction("_ofxOsc_Sender_create", [](ArgumentList) { return Value(senders.add()); });
    ctx.registerFunction("_ofxOsc_Sender_destroy", [](ArgumentList a) { senders.items.erase(a.get<int>(0, -1)); return Value(); });
    ctx.registerFunction("_ofxOsc_Sender_setup", [](ArgumentList a) {
        ofxOscSenderSettings settings;
        settings.host = text(a, 1);
        settings.port = int(number(a, 2));
        settings.broadcast = a.get<bool>(3, true);
        settings.silent = a.get<bool>(4, false);
        auto& sender = senders.get(a);
        sender.clear(); // otherwise it would keep the old address if this fails
        return Value(sender.setup(settings));
    });
    ctx.registerFunction("_ofxOsc_Sender_isReady", [](ArgumentList a) { return Value(senders.get(a).isReady()); });
    // The object, the address, one OSC type for each value, and the values.
    ctx.registerFunction("_ofxOsc_Sender_send", [](ArgumentList a) {
        auto& sender = senders.get(a);
        ofxOscMessage m(text(a, 1));
        const auto types = text(a, 2);
        for (size_t i = 0; i < types.size(); ++i) {
            const auto value = i + 3;
            switch (types[i]) {
                case 'i': m.addInt32Arg(int32_t(number(a, value))); break;
                case 'h':
                    if (!has64Bits) throw std::range_error("ofxOsc cannot send whole numbers above 32 bits on this system, use osc.double(value)");
                    m.addInt64Arg(int64_t(number(a, value)));
                    break;
                case 'f': m.addFloatArg(float(number(a, value))); break;
                case 'd': m.addDoubleArg(number(a, value)); break;
                case 's': m.addStringArg(text(a, value)); break;
                case 'b': m.addBlobArg(decode(text(a, value))); break;
                case 'T': m.addBoolArg(true); break;
                case 'F': m.addBoolArg(false); break;
                case 'N': m.addNoneArg(); break;
                default: throw std::invalid_argument("Unknown OSC type");
            }
        }
        checkSize(m);
        return Value(sender.sendMessage(m));
    });
    ctx.registerFunction("_ofxOsc_Sender_sendBlob", [](ArgumentList a) {
        return Value(sendBlob(senders.get(a), text(a, 1), decode(text(a, 2))));
    });
    ctx.registerFunction("_ofxOsc_Sender_sendBlobFromFile", [](ArgumentList a) {
        auto& sender = senders.get(a);
        const auto data = ofBufferFromFile(text(a, 2), true);
        return Value(data.size() ? sendBlob(sender, text(a, 1), data) : 0.0);
    });
}

const char* const classes = R"js(
if (typeof ofx === "undefined") globalThis.ofx = {};
ofx.osc = (() => {
    const isPort = p => Number.isInteger(p) && p > 0 && p <= 65535;
    const isText = s => typeof s === "string" && s !== "" && !s.includes("\0");
    const optional = (value, type) => value === undefined || typeof value === type;
    const invalid = name => { throw new TypeError("Invalid arguments for " + name); };
    const typed = (type, value) => typeof value === "number" ? Object.freeze({ type, value }) : invalid("osc." + type);

    // Returns the OSC type and the value for C++.
    const encode = v => {
        switch (typeof v) {
            case "number":
                if (Number.isSafeInteger(v)) return [v === (v | 0) ? "i" : "h", v];
                return [Number.isFinite(v) && Math.abs(v) > 3.4028234663852886e38 ? "d" : "f", v];
            case "boolean": return [v ? "T" : "F", 0];
            case "string":
                if (v.includes("\0")) break;
                return ["s", v];
            case "object":
                if (v === null) return ["N", 0];
                if (v.type === "float" && typeof v.value === "number") return ["f", v.value];
                if (v.type === "double" && typeof v.value === "number") return ["d", v.value];
                if (v.type === "blob" && typeof v.base64 === "string") return ["b", v.base64];
        }
        throw new TypeError("OSC messages can contain numbers, strings, booleans, null and blobs");
    };

    class Receiver {
        #id = _ofxOsc_Receiver_create();
        #owner = _ofxChoc_own("osc.receiver", this.#id);
        constructor(...a) { if (a.length) this.setup(...a); }
        setup(...a) {
            const s = a.length === 1 ? (typeof a[0] === "object" && a[0] ? a[0] : { port: a[0] }) : { host: a[0], port: a[1] };
            const { host = "0.0.0.0", port, reuse } = s;
            if (a.length < 1 || a.length > 2 || !isText(host) || !isPort(port) || !optional(reuse, "boolean")) invalid("Receiver.setup");
            return _ofxOsc_Receiver_setup(this.#id, host, port, reuse ?? true);
        }
        start() { return _ofxOsc_Receiver_start(this.#id); }
        stop() { _ofxOsc_Receiver_stop(this.#id); }
        isListening() { return _ofxOsc_Receiver_isListening(this.#id); }
        getPort() { return _ofxOsc_Receiver_getPort(this.#id); }
        hasWaitingMessages() { return _ofxOsc_Receiver_hasWaitingMessages(this.#id); }
        getNextMessage() {
            const m = _ofxOsc_Receiver_getNextMessage(this.#id);
            if (!m) return null;
            m.args = m.args.map(v => v ?? null);
            return m;
        }
        destroy() { _ofxOsc_Receiver_destroy(this.#id); }
    }

    class Sender {
        #id = _ofxOsc_Sender_create();
        #owner = _ofxChoc_own("osc.sender", this.#id);
        constructor(...a) { if (a.length) this.setup(...a); }
        setup(...a) {
            const { host = "localhost", port, broadcast, silent } =
                a.length === 1 && typeof a[0] === "object" && a[0] ? a[0] : { host: a[0] ?? "", port: a[1], silent: a[2] };
            if (a.length < 1 || a.length > 3 || !isText(host) || !isPort(port) || !optional(broadcast, "boolean") || !optional(silent, "boolean"))
                invalid("Sender.setup");
            return _ofxOsc_Sender_setup(this.#id, host, port, broadcast ?? true, silent ?? false);
        }
        isReady() { return _ofxOsc_Sender_isReady(this.#id); }
        send(address, ...args) {
            if (!isText(address)) invalid("Sender.send");
            const values = args.map(encode);
            return _ofxOsc_Sender_send(this.#id, address, values.map(v => v[0]).join(""), ...values.map(v => v[1]));
        }
        sendBlob(address, base64) {
            if (!isText(address) || typeof base64 !== "string") invalid("Sender.sendBlob");
            return _ofxOsc_Sender_sendBlob(this.#id, address, base64);
        }
        sendBlobFromFile(address, path) {
            if (!isText(address) || !isText(path)) invalid("Sender.sendBlobFromFile");
            return _ofxOsc_Sender_sendBlobFromFile(this.#id, address, path);
        }
        destroy() { _ofxOsc_Sender_destroy(this.#id); }
    }

    return {
        Receiver, Sender,
        float: value => typed("float", value),
        double: value => typed("double", value),
        isBlob: v => typeof v === "object" && v !== null && v.type === "blob"
    };
})();
)js";

} // namespace

// Called at the start and after each reload.
extern "C" void ofxChoc_registerChocon(choc::javascript::Context& ctx) {
    registerReceiver(ctx);
    registerSender(ctx);
    ctx.run(classes);
}

// Called before a reload.
extern "C" void ofxChoc_clearChocon() {
    receivers.items.clear();
    senders.items.clear();
}

// Called when JavaScript drops the last reference to a token of _ofxChoc_own().
extern "C" void ofxChoc_releaseObject(const char* kind, int id) {
    if (kind == std::string("osc.receiver")) receivers.items.erase(id);
    if (kind == std::string("osc.sender")) senders.items.erase(id);
}
