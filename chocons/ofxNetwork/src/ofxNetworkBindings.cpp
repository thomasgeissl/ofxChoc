// ofxNetwork chocon: ofx.network.TCPClient, TCPServer and UDP for ofJsRuntime. Build it with ../Makefile.
//
// Uses the sockets of ofxNetwork, but not its classes ofxTCPClient and ofxTCPServer: with sockets that do not block,
// those lose parts of large messages, and receive() keeps back a message until the next one arrives.

#include "ofxNetwork.h"
#include "ofxNetworkUtils.h"
#include "ofEvents.h"
#include "ofLog.h"
#include "chocon.h"
#include "choconStore.h"

#include <algorithm>
#include <cstring>
#include <map>
#include <optional>
#include <string_view>
#include <vector>

#if defined(TARGET_WIN32)
#include <mstcpip.h>
#ifndef SIO_UDP_CONNRESET
#define SIO_UDP_CONNRESET _WSAIOW(IOC_VENDOR, 12)
#endif
#endif

OFXCHOC_CHOCON

namespace {

using choc::javascript::ArgumentList;
using choc::value::Value;

constexpr size_t maxWaiting = 64 << 20; // bytes in each direction of a connection
constexpr size_t maxClients = 100;
constexpr size_t maxDatagram = 65507;

bool isTemporary(int error) {
    return error == OFXNETWORK_ERROR(WOULDBLOCK) || error == OFXNETWORK_ERROR(INTR)
#if !defined(TARGET_WIN32)
        || error == EAGAIN
#endif
        ;
}

// JavaScript gets bytes as text with the characters 1 to 256, which is faster than an array. 256 stands for 0,
// because the values of CHOC cannot hold text with zeros.
std::string fromBytes(std::string_view bytes) {
    std::string text;
    text.reserve(bytes.size() + bytes.size() / 2);
    for (const unsigned char byte : bytes) {
        if (!byte) text += "\xC4\x80";
        else if (byte < 128) text += char(byte);
        else {
            text += char(0xC0 | byte >> 6);
            text += char(0x80 | (byte & 63));
        }
    }
    return text;
}

std::string toBytes(std::string_view text) {
    std::string bytes;
    bytes.reserve(text.size());
    for (size_t i = 0; i < text.size(); ++i) {
        const unsigned char c = text[i];
        if (c < 128 || i + 1 == text.size()) bytes += char(c);
        else bytes += char((c & 3) << 6 | (text[++i] & 63));
    }
    return bytes;
}

/// Text without zeros, which ofxNetwork removes too.
Value createText(std::string text) {
    text.erase(std::remove(text.begin(), text.end(), '\0'), text.end());
    return choc::value::createString(text);
}

std::string text(ArgumentList args, size_t i) { return args.get<std::string>(i, {}); }
int number(ArgumentList args, size_t i) { return args.get<int>(i, 0); }

/// The text or bytes to send, and whether it is bytes.
std::string content(ArgumentList args, size_t i) {
    return args.get<bool>(i + 1, false) ? toBytes(text(args, i)) : text(args, i);
}

/// One end of a TCP connection.
class Connection {
public:
    ofxTCPManager socket;
    std::string delimiter = "[/TCP]"; // as in ofxNetwork
    std::string host;
    int port = 0;

    void start() {
        socket.SetNonBlocking(true);
        open = true;
    }

    void close() {
        if (open && pending()) ofLogWarning("ofx.network") << "The connection to " << host << " closed before " << pending() << " bytes were sent";
        open = false;
        socket.Close();
        out.clear();
        sent = 0;
    }

    size_t pending() const { return out.size() - sent; }

    /// Sends now what the system takes, and the rest later.
    bool send(std::string_view data) {
        if (!open) return false;
        if (pending() + data.size() > maxWaiting) {
            ofLogError("ofx.network") << host << " receives too slowly, a message was not sent";
            return false;
        }
        out += data;
        flush();
        return open;
    }

    void flush() {
        while (open && pending()) {
            const auto count = socket.Send(out.data() + sent, int(std::min<size_t>(pending(), 1 << 20)));
            if (count > 0) sent += size_t(count);
            else if (isTemporary(ofxNetworkGetLastError())) break;
            else close();
        }
        if (!pending()) {
            out.clear();
            sent = 0;
        } else if (sent > (1 << 20)) {
            out.erase(0, sent);
            sent = 0;
        }
    }

    /// Stays true until the last received data was read.
    bool isConnected() {
        if (!open) return false;
        char byte;
        const auto count = socket.PeekReceive(&byte, 1);
        if (count == 0 || (count < 0 && !isTemporary(ofxNetworkGetLastError()))) close();
        return open;
    }

    /// The next text that ends with the delimiter.
    std::optional<std::string> receive() {
        auto end = findDelimiter();
        if (end == std::string::npos) {
            read();
            end = findDelimiter();
        }
        if (end == std::string::npos) {
            if (in.size() - begin >= maxWaiting) {
                ofLogError("ofx.network") << "Closed the connection to " << host << ", it sends no delimiter";
                close();
                clearReceived();
            }
            return {};
        }
        skipZero();
        std::string message = in.substr(begin, end - begin);
        begin = searched = end + delimiter.size();
        afterDelimiter = true;
        if (begin == in.size()) clearReceived();
        else if (begin > (1 << 16)) {
            in.erase(0, begin);
            begin = searched = 0;
        }
        return message;
    }

    std::string receiveBytes() {
        read();
        skipZero();
        auto bytes = in.substr(begin);
        clearReceived();
        return bytes;
    }

    bool hasMessage() { return findDelimiter() != std::string::npos; }

private:
    bool open = false;
    std::string in, out;
    size_t begin = 0, searched = 0; // in the received data
    size_t sent = 0;
    bool afterDelimiter = false;

    // ofxNetwork sends a zero after each delimiter.
    void skipZero() {
        if (!afterDelimiter || begin == in.size()) return;
        if (in[begin] == 0) searched = std::max(searched, ++begin);
        afterDelimiter = false;
    }

    void clearReceived() {
        in.clear();
        begin = searched = 0;
    }

    size_t findDelimiter() {
        const auto end = in.find(delimiter, searched);
        // The delimiter may have arrived only in part.
        if (end == std::string::npos) searched = std::max(begin, in.size() - std::min(in.size(), delimiter.size() - 1));
        return end;
    }

    void read() {
        std::vector<char> buffer(1 << 16);
        while (open && in.size() - begin < maxWaiting) {
            const auto count = socket.Receive(buffer.data(), int(buffer.size()));
            if (count > 0) in.append(buffer.data(), size_t(count));
            else if (count < 0 && isTemporary(ofxNetworkGetLastError())) break;
            else close();
        }
    }
};

struct Client {
    std::unique_ptr<Connection> connection = std::make_unique<Connection>();

    bool setup(const std::string& host, int port, const std::string& delimiter, int timeout) {
        connection = std::make_unique<Connection>(); // closes the old one
        connection->host = host;
        connection->port = port;
        connection->delimiter = delimiter;
        connection->socket.SetTimeoutConnect(timeout);
        if (connection->socket.Create() && connection->socket.Connect(host.c_str(), (unsigned short)port)) {
            connection->start();
            return true;
        }
        connection->socket.Close();
        ofLogError("ofx.network") << "Cannot connect to " << host << ":" << port;
        return false;
    }
};

struct Server {
    std::unique_ptr<ofxTCPManager> listener;
    std::map<int, std::unique_ptr<Connection>> clients;
    std::string delimiter;
    int port = 0, nextId = 0;

    bool setup(int newPort, const std::string& newDelimiter) {
        close();
        port = newPort;
        delimiter = newDelimiter;
        listener = std::make_unique<ofxTCPManager>();
#if defined(TARGET_WIN32)
        const bool reuse = false; // would share the port with other programs there
#else
        const bool reuse = true; // otherwise it is blocked for some time after a restart
#endif
        if (listener->Create() && listener->Bind((unsigned short)port, reuse) && listener->Listen(32) && listener->SetNonBlocking(true)) return true;
        ofLogError("ofx.network") << "Cannot listen on port " << port;
        listener.reset();
        return false;
    }

    void close() {
        listener.reset();
        clients.clear();
    }

    void update() {
        while (listener && clients.size() < maxClients) {
            auto client = std::make_unique<Connection>();
            if (!listener->Accept(client->socket)) break;
            InetAddr address;
            if (client->socket.GetRemoteAddr(&address)) {
                client->host = address.DottedDecimal();
                client->port = address.GetPort();
            }
            client->delimiter = delimiter;
            client->start();
            clients[nextId++] = std::move(client);
        }
        for (auto it = clients.begin(); it != clients.end();) {
            it->second->flush();
            if (it->second->isConnected() || it->second->hasMessage()) ++it;
            else it = clients.erase(it);
        }
    }

    Connection* find(int id) {
        auto it = clients.find(id);
        return it == clients.end() ? nullptr : it->second.get();
    }
};

class Udp : public ofxUDPManager {
public:
    bool setup(const std::string& host, int port, int receivePort, const std::string& multicast, bool broadcast, bool reuse, int ttl) {
        Close();
        hasTarget = false;
        if (start(host, port, receivePort, multicast, broadcast, reuse, ttl)) return true;
        ofLogError("ofx.network") << "Cannot set up UDP" << (receivePort ? " on port " + std::to_string(receivePort) : "")
                                  << (port ? " to " + host + ":" + std::to_string(port) : "");
        Close();
        return false;
    }

    bool send(const std::string& data) {
        if (data.size() > maxDatagram)
            throw std::length_error("The message has " + std::to_string(data.size()) + " bytes, but at most 65507 are possible");
        if (!HasSocket() || !hasTarget) return false;
        saClient = target; // Receive() replaces it with the address of the sender
        return Send(data.data(), int(data.size())) == int(data.size());
    }

    std::optional<std::string> receive() {
        if (!HasSocket()) return {};
        if (buffer.empty()) buffer.resize(65536);
        const auto count = Receive(buffer.data(), int(buffer.size()));
        if (count <= 0) return {};
        return std::string(buffer.data(), size_t(count));
    }

private:
    sockaddr_in target {};
    bool hasTarget = false;
    std::vector<char> buffer;

    bool start(const std::string& host, int port, int receivePort, const std::string& multicast, bool broadcast, bool reuse, int ttl) {
        if (!Create()) return false;
        SetNonBlocking(true);
        SetReuseAddress(reuse);
#if defined(TARGET_OSX)
        const int share = reuse; // Create() always turns it on
        setsockopt(m_hSocket, SOL_SOCKET, SO_REUSEPORT, &share, sizeof(share));
#elif defined(TARGET_WIN32)
        // Otherwise receiving fails after sending to a port that nobody listens to.
        BOOL report = FALSE;
        DWORD size = 0;
        WSAIoctl(m_hSocket, SIO_UDP_CONNRESET, &report, sizeof(report), nullptr, 0, &size, nullptr, nullptr);
#endif
        SetEnableBroadcast(broadcast);
        SetSendBufferSize(1 << 17); // some systems have less than the largest message
        SetReceiveBufferSize(1 << 18);
        SetTTL(ttl);
        std::memset(&saServer, 0, sizeof(saServer));
        if (receivePort) {
            auto group = multicast;
            if (!(group.empty() ? Bind((unsigned short)receivePort) : BindMcast(group.data(), (unsigned short)receivePort))) return false;
        }
        if (port) {
            if (!Connect(host.c_str(), (unsigned short)port)) return false; // only finds the address
            target = saClient;
            hasTarget = true;
        }
        return true;
    }
};

ofxChoc::ChoconStore<Client> clients { "TCPClient" };
ofxChoc::ChoconStore<Server> servers { "TCPServer" };
ofxChoc::ChoconStore<Udp> sockets { "UDP" };

// Accepts connections and sends the rest of large messages before each update. Exists only while it is needed.
ofEventListener onUpdate;

void listen() {
    if (clients.items.empty() && servers.items.empty()) onUpdate.unsubscribe();
    else onUpdate = ofEvents().update.newListener([](ofEventArgs&) {
        for (auto& [id, client] : clients.items) client->connection->flush();
        for (auto& [id, server] : servers.items) server->update();
    });
}

Value optionalText(const std::optional<std::string>& message) { return message ? createText(*message) : Value(); }

void registerClient(choc::javascript::Context& ctx) {
    ctx.registerFunction("_ofxNetwork_TCPClient_create", [](ArgumentList) {
        const auto id = clients.add();
        listen();
        return Value(id);
    });
    ctx.registerFunction("_ofxNetwork_TCPClient_destroy", [](ArgumentList a) {
        clients.items.erase(a.get<int>(0, -1));
        listen();
        return Value();
    });
    ctx.registerFunction("_ofxNetwork_TCPClient_setup", [](ArgumentList a) {
        return Value(clients.get(a).setup(text(a, 1), number(a, 2), text(a, 3), number(a, 4)));
    });
    ctx.registerFunction("_ofxNetwork_TCPClient_close", [](ArgumentList a) { clients.get(a).connection->close(); return Value(); });
    ctx.registerFunction("_ofxNetwork_TCPClient_isConnected", [](ArgumentList a) { return Value(clients.get(a).connection->isConnected()); });
    ctx.registerFunction("_ofxNetwork_TCPClient_getPendingBytes", [](ArgumentList a) { return Value(double(clients.get(a).connection->pending())); });
    ctx.registerFunction("_ofxNetwork_TCPClient_send", [](ArgumentList a) {
        auto& connection = *clients.get(a).connection;
        return Value(connection.send(text(a, 1) + connection.delimiter + '\0'));
    });
    ctx.registerFunction("_ofxNetwork_TCPClient_sendRaw", [](ArgumentList a) { return Value(clients.get(a).connection->send(content(a, 1))); });
    ctx.registerFunction("_ofxNetwork_TCPClient_receive", [](ArgumentList a) { return optionalText(clients.get(a).connection->receive()); });
    ctx.registerFunction("_ofxNetwork_TCPClient_receiveBytes", [](ArgumentList a) {
        return choc::value::createString(fromBytes(clients.get(a).connection->receiveBytes()));
    });
}

// After the server, functions for one client get its id.
void registerServer(choc::javascript::Context& ctx) {
    ctx.registerFunction("_ofxNetwork_TCPServer_create", [](ArgumentList) {
        const auto id = servers.add();
        listen();
        return Value(id);
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_destroy", [](ArgumentList a) {
        servers.items.erase(a.get<int>(0, -1));
        listen();
        return Value();
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_setup", [](ArgumentList a) { return Value(servers.get(a).setup(number(a, 1), text(a, 2))); });
    ctx.registerFunction("_ofxNetwork_TCPServer_close", [](ArgumentList a) { servers.get(a).close(); return Value(); });
    ctx.registerFunction("_ofxNetwork_TCPServer_isListening", [](ArgumentList a) { return Value(servers.get(a).listener != nullptr); });
    ctx.registerFunction("_ofxNetwork_TCPServer_getPort", [](ArgumentList a) {
        auto& server = servers.get(a);
        return Value(server.listener ? server.port : 0);
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_getClients", [](ArgumentList a) {
        auto result = choc::value::createEmptyArray();
        for (auto& [id, client] : servers.get(a).clients)
            result.addArrayElement(choc::value::createObject("", "id", int32_t(id), "host", client->host, "port", int32_t(client->port)));
        return result;
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_isClientConnected", [](ArgumentList a) {
        auto* client = servers.get(a).find(number(a, 1));
        return Value(client && client->isConnected());
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_getPendingBytes", [](ArgumentList a) {
        auto* client = servers.get(a).find(number(a, 1));
        return Value(client ? double(client->pending()) : 0.0);
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_disconnectClient", [](ArgumentList a) {
        auto& server = servers.get(a);
        if (auto* client = server.find(number(a, 1))) client->close();
        return Value(server.clients.erase(number(a, 1)) > 0);
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_send", [](ArgumentList a) {
        auto& server = servers.get(a);
        auto* client = server.find(number(a, 1));
        return Value(client && client->send(text(a, 2) + server.delimiter + '\0'));
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_sendToAll", [](ArgumentList a) {
        auto& server = servers.get(a);
        const auto message = text(a, 1) + server.delimiter + '\0';
        for (auto& [id, client] : server.clients) client->send(message);
        return Value();
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_sendRaw", [](ArgumentList a) {
        auto* client = servers.get(a).find(number(a, 1));
        return Value(client && client->send(content(a, 2)));
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_sendRawToAll", [](ArgumentList a) {
        const auto data = content(a, 1);
        for (auto& [id, client] : servers.get(a).clients) client->send(data);
        return Value();
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_receive", [](ArgumentList a) {
        auto* client = servers.get(a).find(number(a, 1));
        return client ? optionalText(client->receive()) : Value();
    });
    ctx.registerFunction("_ofxNetwork_TCPServer_receiveBytes", [](ArgumentList a) {
        auto* client = servers.get(a).find(number(a, 1));
        return choc::value::createString(client ? fromBytes(client->receiveBytes()) : "");
    });
}

void registerUdp(choc::javascript::Context& ctx) {
    ctx.registerFunction("_ofxNetwork_UDP_create", [](ArgumentList) { return Value(sockets.add()); });
    ctx.registerFunction("_ofxNetwork_UDP_destroy", [](ArgumentList a) { sockets.items.erase(a.get<int>(0, -1)); return Value(); });
    ctx.registerFunction("_ofxNetwork_UDP_setup", [](ArgumentList a) {
        return Value(sockets.get(a).setup(text(a, 1), number(a, 2), number(a, 3), text(a, 4), a.get<bool>(5, true), a.get<bool>(6, false), number(a, 7)));
    });
    ctx.registerFunction("_ofxNetwork_UDP_close", [](ArgumentList a) { sockets.get(a).Close(); return Value(); });
    ctx.registerFunction("_ofxNetwork_UDP_send", [](ArgumentList a) { return Value(sockets.get(a).send(content(a, 1))); });
    ctx.registerFunction("_ofxNetwork_UDP_getNextMessage", [](ArgumentList a) -> Value {
        auto& socket = sockets.get(a);
        const auto data = socket.receive();
        if (!data) return {};
        std::string host;
        int port = 0;
        socket.GetRemoteAddr(host, port);
        return choc::value::createObject("", "data", fromBytes(*data), "remoteHost", host, "remotePort", int32_t(port));
    });
}

const char* const classes = R"js(
if (typeof ofx === "undefined") globalThis.ofx = {};
ofx.network = (() => {
    const isPort = p => Number.isInteger(p) && p > 0 && p <= 65535;
    const isText = s => typeof s === "string" && s !== "" && !s.includes("\0");
    const optional = (value, type) => value === undefined || typeof value === type;
    const isObject = v => typeof v === "object" && v !== null;
    const invalid = name => { throw new TypeError("Invalid arguments for " + name); };
    const isByte = v => Number.isInteger(v) && v >= 0 && v <= 255;

    const checkText = (text, name) => typeof text === "string" && !text.includes("\0") ? text : invalid(name);

    // Returns text for C++, and whether each character is a byte.
    const encode = (v, name) => {
        if (typeof v === "string") return [checkText(v, name), false];
        if (v instanceof ArrayBuffer) v = new Uint8Array(v);
        else if (ArrayBuffer.isView(v)) v = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
        else if (!Array.isArray(v) || !v.every(isByte)) invalid(name);
        let text = "";
        for (let i = 0; i < v.length; i += 4096) text += String.fromCharCode.apply(null, v.slice(i, i + 4096));
        return [text.replace(/\0/g, "\u0100"), true];
    };
    const decode = text => {
        const bytes = new Uint8Array(text.length);
        for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i); // 256 becomes 0
        return bytes;
    };

    class TCPClient {
        #id = _ofxNetwork_TCPClient_create();
        #owner = _ofxChoc_own("network.client", this.#id);
        constructor(...a) { if (a.length) this.setup(...a); }
        setup(...a) {
            const { host = "localhost", port, delimiter = "[/TCP]", timeout = 5 } = a.length === 1 && isObject(a[0]) ? a[0] : { host: a[0] ?? "", port: a[1] };
            if (a.length < 1 || a.length > 2 || !isText(host) || !isPort(port) || !isText(delimiter)
                || !Number.isInteger(timeout) || timeout < 1 || timeout > 3600) invalid("TCPClient.setup");
            return _ofxNetwork_TCPClient_setup(this.#id, host, port, delimiter, timeout);
        }
        close() { _ofxNetwork_TCPClient_close(this.#id); }
        isConnected() { return _ofxNetwork_TCPClient_isConnected(this.#id); }
        getPendingBytes() { return _ofxNetwork_TCPClient_getPendingBytes(this.#id); }
        send(text) { return _ofxNetwork_TCPClient_send(this.#id, checkText(text, "TCPClient.send")); }
        sendRaw(data) { return _ofxNetwork_TCPClient_sendRaw(this.#id, ...encode(data, "TCPClient.sendRaw")); }
        receive() { return _ofxNetwork_TCPClient_receive(this.#id) ?? null; }
        receiveBytes() { return decode(_ofxNetwork_TCPClient_receiveBytes(this.#id)); }
        destroy() { _ofxNetwork_TCPClient_destroy(this.#id); }
    }

    class TCPServer {
        #id = _ofxNetwork_TCPServer_create();
        #owner = _ofxChoc_own("network.server", this.#id);
        constructor(...a) { if (a.length) this.setup(...a); }
        setup(...a) {
            const { port, delimiter = "[/TCP]" } = isObject(a[0]) ? a[0] : { port: a[0] };
            if (a.length !== 1 || !isPort(port) || !isText(delimiter)) invalid("TCPServer.setup");
            return _ofxNetwork_TCPServer_setup(this.#id, port, delimiter);
        }
        #client(id, name) { return Number.isInteger(id) ? id : invalid("TCPServer." + name); }
        close() { _ofxNetwork_TCPServer_close(this.#id); }
        isListening() { return _ofxNetwork_TCPServer_isListening(this.#id); }
        getPort() { return _ofxNetwork_TCPServer_getPort(this.#id); }
        getClients() { return _ofxNetwork_TCPServer_getClients(this.#id); }
        isClientConnected(id) { return _ofxNetwork_TCPServer_isClientConnected(this.#id, this.#client(id, "isClientConnected")); }
        disconnectClient(id) { return _ofxNetwork_TCPServer_disconnectClient(this.#id, this.#client(id, "disconnectClient")); }
        getPendingBytes(id) { return _ofxNetwork_TCPServer_getPendingBytes(this.#id, this.#client(id, "getPendingBytes")); }
        send(id, text) { return _ofxNetwork_TCPServer_send(this.#id, this.#client(id, "send"), checkText(text, "TCPServer.send")); }
        sendToAll(text) { _ofxNetwork_TCPServer_sendToAll(this.#id, checkText(text, "TCPServer.sendToAll")); }
        sendRaw(id, data) { return _ofxNetwork_TCPServer_sendRaw(this.#id, this.#client(id, "sendRaw"), ...encode(data, "TCPServer.sendRaw")); }
        sendRawToAll(data) { _ofxNetwork_TCPServer_sendRawToAll(this.#id, ...encode(data, "TCPServer.sendRawToAll")); }
        receive(id) { return _ofxNetwork_TCPServer_receive(this.#id, this.#client(id, "receive")) ?? null; }
        receiveBytes(id) { return decode(_ofxNetwork_TCPServer_receiveBytes(this.#id, this.#client(id, "receiveBytes"))); }
        destroy() { _ofxNetwork_TCPServer_destroy(this.#id); }
    }

    class UDPMessage {
        #data;
        constructor({ data, remoteHost, remotePort }) {
            this.#data = data;
            this.remoteHost = remoteHost;
            this.remotePort = remotePort;
        }
        get bytes() { return decode(this.#data); }
        get text() { return _ofxNetwork_text(this.#data); }
    }

    class UDP {
        #id = _ofxNetwork_UDP_create();
        #owner = _ofxChoc_own("network.udp", this.#id);
        constructor(...a) { if (a.length) this.setup(...a); }
        setup(...a) {
            const s = a.length === 1 ? (isObject(a[0]) ? a[0] : { receivePort: a[0] }) : { host: a[0] ?? "", port: a[1] };
            const { host = "localhost", port, receivePort, multicast, broadcast, reuse, ttl = 1 } = s;
            if (a.length < 1 || a.length > 2 || !isText(host) || (port === undefined && receivePort === undefined)
                || (port !== undefined && !isPort(port)) || (receivePort !== undefined && !isPort(receivePort))
                || (multicast !== undefined && (!isText(multicast) || receivePort === undefined))
                || !optional(broadcast, "boolean") || !optional(reuse, "boolean") || !isByte(ttl)) invalid("UDP.setup");
            return _ofxNetwork_UDP_setup(this.#id, host, port ?? 0, receivePort ?? 0, multicast ?? "", broadcast ?? true, reuse ?? false, ttl);
        }
        close() { _ofxNetwork_UDP_close(this.#id); }
        send(data) { return _ofxNetwork_UDP_send(this.#id, ...encode(data, "UDP.send")); }
        getNextMessage() {
            const m = _ofxNetwork_UDP_getNextMessage(this.#id);
            return m ? new UDPMessage(m) : null;
        }
        destroy() { _ofxNetwork_UDP_destroy(this.#id); }
    }

    return { TCPClient, TCPServer, UDP };
})();
)js";

} // namespace

// Called at the start and after each reload.
extern "C" void ofxChoc_registerChocon(choc::javascript::Context& ctx) {
    registerClient(ctx);
    registerServer(ctx);
    registerUdp(ctx);
    ctx.registerFunction("_ofxNetwork_text", [](ArgumentList a) { return createText(toBytes(text(a, 0))); });
    ctx.run(classes);
}

// Called before a reload.
extern "C" void ofxChoc_clearChocon() {
    clients.items.clear();
    servers.items.clear();
    sockets.items.clear();
    listen();
}

// Called when JavaScript drops the last reference to a token of _ofxChoc_own().
extern "C" void ofxChoc_releaseObject(const char* kind, int id) {
    const std::string name = kind;
    if (name == "network.client") clients.items.erase(id);
    else if (name == "network.server") servers.items.erase(id);
    else if (name == "network.udp") sockets.items.erase(id);
    else return;
    listen();
}
