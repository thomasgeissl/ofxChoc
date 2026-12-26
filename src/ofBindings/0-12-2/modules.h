#pragma once
#include "bundler.h"
#include "webModules.h"
#include <cctype>
#include <chrono>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <map>
#include <optional>
#include <set>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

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
        const auto folder = fs::path(main).parent_path();
        // These get here without esbuild only.
        if (Bundler::isPackage(name)) throw std::runtime_error("Cannot find module '" + name + "'. " + Bundler::advice(folder, name));
        const auto result = find(importer, name);
        if (Bundler::isTypeScript(result)) throw std::runtime_error("Cannot load module '" + name + "'. " + Bundler::advice(folder, ""));
        return result;
    }

    /// Returns the sketch and all it imports as one module, if esbuild is necessary and installed.
    std::optional<std::string> bundle(const std::string& source, const std::string& epilogue) {
        std::set<std::string> seen { main };
        if (!needsBundler(main, source, seen)) return {};
        const auto folder = fs::path(main).parent_path();
        for (const auto& file : Bundler::installations(folder)) watch(file.generic_string());
        const auto esbuild = Bundler::find(folder);
        if (!esbuild && Bundler::isTypeScript(main)) throw std::runtime_error(Bundler::advice(folder, ""));
        if (!esbuild) return {}; // resolve() explains it, if the sketch does import a package
        auto result = Bundler::run(*esbuild, main, source, epilogue);
        positions = std::move(result.positions);
        for (const auto& file : result.files) // packages only change when npm installs them
            if (!stamps.count(file) && file.find("/node_modules/") == std::string::npos) watch(file);
        return result.code;
    }

    /// Replaces positions in a bundle with those in the files of the user.
    std::string describe(const std::string& error) const { return positions.original(error); }

    void clear() {
        stamps.clear();
        positions = {};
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

    Positions positions;

    std::string find(const std::string& importer, const std::string& name) {
        const fs::path path(name);
        const auto file = path.is_absolute() ? path : fs::path(importer.empty() ? main : importer).parent_path() / path;
        std::vector<fs::path> candidates;
        for (const char* extension : { "", ".js", ".ts" }) {
            candidates.push_back(file);
            candidates.back() += extension;
            if (fs::is_regular_file(candidates.back())) return nameOf(candidates.back());
        }
        // Load the sketch again when the file appears.
        for (const auto& candidate : candidates) watch(nameOf(candidate));
        throw std::runtime_error("Cannot find module '" + name + "', imported by " + (importer.empty() ? main : importer));
    }

    /// Whether the files contain TypeScript or import packages. Comments can cause a wrong yes.
    /// Also watches the files, because esbuild does not list them after errors.
    bool needsBundler(const std::string& name, const std::string& source, std::set<std::string>& seen) {
        bool result = Bundler::isTypeScript(name);
        for (const auto& import : importsOf(source, true)) {
            if (Address::isAddress(import)) continue;
            if (Bundler::isPackage(import)) {
                result = true;
                continue;
            }
            try {
                const auto file = find(name, import);
                if (!seen.insert(file).second) continue;
                if (file.find("/node_modules/") != std::string::npos) {
                    result = true;
                    continue;
                }
                if (const auto content = read(file)) result = needsBundler(file, *content, seen) || result;
            } catch (const std::exception&) {} // reported when the sketch runs
        }
        return result;
    }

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
