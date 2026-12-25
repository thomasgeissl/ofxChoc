#pragma once
#include "webModules.h"
#include <cctype>
#include <chrono>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <map>
#include <optional>
#include <stdexcept>
#include <string>
#include <utility>

// The files of a sketch that consists of several modules, see "Modules" in tools/bindings/README.md.
namespace ofxChocModules {

namespace fs = std::filesystem;

/// Reads files and finds out whether one of them has changed since.
class Files {
public:
    /// The module names in the engine. Each file has only one.
    static std::string nameOf(const fs::path& path) { return fs::weakly_canonical(path).generic_string(); }

    std::string main; // the name of the sketch
    Web web;

    std::optional<std::string> read(const std::string& name) {
        if (Address::isAddress(name)) return web.read(name);
        watch(name); // before reading, to notice changes meanwhile
        std::ifstream stream(name, std::ios::binary);
        if (!stream || !fs::is_regular_file(name)) return {};
        return std::string(std::istreambuf_iterator<char>(stream), {});
    }

    /// Call this if a module from read() is valid.
    void accept(const std::string& name, const std::string& source) {
        if (Address::isAddress(name)) web.keep(name, source);
    }

    /// Finds the module that a file imports.
    std::string resolve(const std::string& importer, const std::string& name) {
        if (Address::isAddress(name) || Address::isAddress(importer)) return Web::resolve(importer, name);
        const fs::path path(name);
        if (name.rfind("./", 0) != 0 && name.rfind("../", 0) != 0 && !path.is_absolute())
            throw std::runtime_error("Cannot find module '" + name + "', use a path such as './" + name + "' or an address such as 'https://esm.sh/" + name + "'");
        const auto file = path.is_absolute() ? path : fs::path(importer.empty() ? main : importer).parent_path() / path;
        auto withExtension = file;
        withExtension += ".js";
        for (const auto& candidate : { file, withExtension })
            if (fs::is_regular_file(candidate)) return nameOf(candidate);
        // Load the sketch again when the file appears.
        watch(nameOf(file));
        watch(nameOf(withExtension));
        throw std::runtime_error("Cannot find module '" + name + "', imported by " + (importer.empty() ? main : importer));
    }

    void clear() {
        stamps.clear();
        web.clear();
    }

    /// Call this in each frame. Deleted files count when they are back, because some editors replace files.
    bool changed() {
        const auto now = std::chrono::steady_clock::now();
        if (now - checked < std::chrono::milliseconds(100)) return false;
        checked = now;
        for (const auto& entry : stamps) {
            const auto stamp = stampOf(entry.first);
            if (stamp && stamp != entry.second) return true;
        }
        return false;
    }

private:
    using Stamp = std::optional<std::pair<fs::file_time_type, uintmax_t>>;
    std::map<std::string, Stamp> stamps;
    std::chrono::steady_clock::time_point checked;

    void watch(const std::string& name) { stamps[name] = stampOf(name); }

    static Stamp stampOf(const std::string& name) {
        std::error_code error;
        const auto time = fs::last_write_time(name, error);
        if (error) return {};
        const auto size = fs::file_size(name, error);
        if (error) return {};
        return std::make_pair(time, size);
    }
};

/// Whether a line starts with import or export. Comments and texts can cause false results.
inline bool mayBeModule(const std::string& source) {
    for (size_t start = 0; start != std::string::npos;) {
        start = source.find_first_not_of(" \t\r\n", start);
        if (start == std::string::npos) return false;
        for (const char* word : { "import", "export" }) {
            if (source.compare(start, 6, word) != 0) continue;
            const char next = start + 6 < source.size() ? source[start + 6] : 'a';
            if (!std::isalnum(static_cast<unsigned char>(next)) && next != '_' && next != '$') return true;
        }
        start = source.find('\n', start);
    }
    return false;
}

} // namespace ofxChocModules
