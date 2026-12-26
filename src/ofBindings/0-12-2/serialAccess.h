#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "../../libs/choc/text/choc_UTF8.h"
#include <algorithm>
#include <string>
#include <vector>
#if defined(TARGET_OSX) || defined(TARGET_LINUX)
#include <termios.h>
#include <unistd.h>
#endif

namespace ofxChocSerial {

/// An ofSerial that can read whole lines. Bytes of an unfinished line wait in `pending`,
/// and the other functions read them first.
struct Port : ofSerial {
    bool setup() { return setup(0, 9600); }

    bool setup(int device, int baud) {
        close();
        return ofSerial::setup(device, baud) && configure();
    }

    /// The native function leaks an earlier connection.
    bool setup(const std::string& name, int baud) {
        close();
        return ofSerial::setup(name, baud) && configure();
    }

    void close() {
        ofSerial::close();
        pending.clear();
    }

    int available() {
        const int native = ofSerial::available();
        return native < 0 ? native : native + int(pending.size());
    }

    int readByte() {
        if (!isInitialized() || pending.empty()) return ofSerial::readByte();
        const auto byte = static_cast<unsigned char>(pending.front());
        pending.erase(0, 1);
        return byte;
    }

    /// Returns what is available, up to `limit` bytes.
    std::string read(size_t limit) {
        if (receive()) limit = std::min(limit, pending.size());
        else limit = 0;
        auto result = pending.substr(0, limit);
        pending.erase(0, limit);
        return result;
    }

    /// Returns false until a line is complete. Removes \n or \r\n at its end.
    bool readLine(std::string& line) {
        if (!receive()) return false;
        const auto end = pending.find('\n');
        if (end == std::string::npos) {
            if (pending.size() < maxLine) return false;
            line = read(maxLine);
            return true;
        }
        line = pending.substr(0, end);
        pending.erase(0, end + 1);
        if (!line.empty() && line.back() == '\r') line.pop_back();
        return true;
    }

    void flush(bool in = true, bool out = true) {
        ofSerial::flush(in, out);
        if (in) pending.clear();
    }

private:
    static constexpr size_t maxLine = 65536;
    std::string pending;

    bool receive() {
        const int size = ofSerial::available(); // logs an error if the port is closed
        if (size < 0) return false;
        if (size == 0) return true;
        std::string bytes(size_t(size), '\0');
        const long count = ofSerial::readBytes(bytes.data(), bytes.size());
        if (count > 0) pending.append(bytes, 0, size_t(count));
        return true;
    }

    bool configure() {
#if defined(TARGET_OSX) || defined(TARGET_LINUX)
        // The native function opens any file.
        termios options;
        if (!isatty(fd) || tcgetattr(fd, &options)) {
            ofLogError("Serial") << "setup(): not a serial port";
            close();
            return false;
        }
        // On macOS, it keeps the line editing, echo and flow control of virtual ports.
        options.c_lflag &= ~tcflag_t(ICANON | ECHO | ISIG | IEXTEN);
        options.c_iflag &= ~tcflag_t(IXON | IXOFF | IXANY | ISTRIP | INPCK | PARMRK | BRKINT);
        tcsetattr(fd, TCSANOW, &options);
#endif
        return true;
    }
};

inline choc::value::Value bytes(const std::string& data) {
    return choc::value::createArray(uint32_t(data.size()), [&](uint32_t i) { return int32_t(static_cast<unsigned char>(data[i])); });
}

/// Decodes UTF-8 to code points, because CHOC cannot pass strings that contain a zero.
/// Invalid bytes become U+FFFD.
inline choc::value::Value text(std::string data) {
    size_t start = 0;
    while (auto* bad = choc::text::findInvalidUTF8Data(data.data() + start, data.size() - start)) {
        const size_t at = size_t(bad - data.data());
        data.replace(at, 1, "\xEF\xBF\xBD");
        start = at + 3;
    }
    std::vector<int32_t> points;
    for (size_t i = 0; i < data.size();) {
        const auto lead = static_cast<unsigned char>(data[i]);
        const int extra = lead < 0x80 ? 0 : lead < 0xE0 ? 1 : lead < 0xF0 ? 2 : 3;
        int32_t point = extra ? lead & (0x3F >> extra) : lead;
        ++i;
        for (int k = 0; k < extra && i < data.size(); ++k) point = point << 6 | (data[i++] & 0x3F);
        points.push_back(point);
    }
    return choc::value::createArray(uint32_t(points.size()), [&](uint32_t i) { return points[i]; });
}

inline choc::value::Value write(Port& port, const choc::value::Value& data) {
    std::string bytes;
    for (uint32_t i = 0; i < data.size(); ++i) bytes += char(static_cast<unsigned char>(data[i].getWithDefault<int32_t>(0)));
    return toJS(port.writeBytes(bytes.data(), bytes.size()));
}

inline choc::value::Value devices(std::vector<ofSerialDeviceInfo> all) {
    auto result = choc::value::createEmptyArray();
    for (auto& d : all)
        result.addArrayElement(choc::value::createObject("", "id", d.getDeviceID(), "path", d.getDevicePath(), "name", d.getDeviceName()));
    return result;
}

} // namespace ofxChocSerial
