#pragma once
#include "ofJson.h"
#include "ofLog.h"
#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <optional>
#include <random>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

// Runs esbuild for TypeScript and packages in node_modules, see "Packages and TypeScript" in tools/bindings/README.md.
namespace ofxChocModules {

namespace fs = std::filesystem;

/// Finds the original lines of a bundle in its source map.
class Positions {
public:
    Positions() = default;

    /// `name` is what the engine calls the bundle, and `folder` is where the paths of the sources start.
    Positions(std::string name, const fs::path& folder, const ofJson& map) : bundle(std::move(name)) {
        for (const auto& source : map.at("sources")) {
            const auto name = source.get<std::string>();
            const auto file = (folder / fs::u8path(name)).lexically_normal();
            // Newer versions of esbuild return URLs such as my%20sketch.ts.
            const auto decoded = (folder / fs::u8path(withoutPercent(name))).lexically_normal();
            std::error_code error;
            sources.push_back((fs::exists(decoded, error) ? decoded : file).generic_string());
        }
        std::stringstream lines_(map.at("mappings").get<std::string>());
        std::string text;
        int source = 0, line = 0;
        while (std::getline(lines_, text, ';')) {
            Line first;
            std::stringstream segments(text);
            while (std::getline(segments, text, ',')) {
                const auto numbers = decode(text); // column, source, line, column, name
                if (numbers.size() < 4) continue;
                source += numbers[1];
                line += numbers[2];
                if (first.source < 0) first = { source, line + 1 };
            }
            lines.push_back(first);
        }
    }

    /// Replaces the positions in an error message.
    std::string original(const std::string& message) const {
        if (bundle.empty()) return message;
        const auto start = bundle + ":";
        std::string result;
        size_t done = 0;
        for (auto at = message.find(start); at != std::string::npos; at = message.find(start, done)) {
            const auto number = at + start.size();
            const auto end = std::min(message.find_first_not_of("0123456789", number), message.size());
            result += message.substr(done, at - done);
            const auto line = end > number && end - number < 9 ? std::stoul(message.substr(number, end - number)) : 0;
            if (line > 0 && line <= lines.size() && lines[line - 1].source >= 0 && lines[line - 1].source < int(sources.size()))
                result += sources[lines[line - 1].source] + ":" + std::to_string(lines[line - 1].line);
            else result += "esbuild:" + message.substr(number, end - number); // its own helper functions
            done = end;
        }
        return result + message.substr(done);
    }

private:
    struct Line { int source = -1, line = 0; };
    std::string bundle;
    std::vector<std::string> sources;
    std::vector<Line> lines;

    static std::string withoutPercent(const std::string& text) {
        std::string result;
        for (size_t i = 0; i < text.size(); ++i) {
            if (text[i] == '%' && i + 2 < text.size() && std::isxdigit(static_cast<unsigned char>(text[i + 1])) && std::isxdigit(static_cast<unsigned char>(text[i + 2]))) {
                result += char(std::stoi(text.substr(i + 1, 2), nullptr, 16));
                i += 2;
            } else result += text[i];
        }
        return result;
    }

    static std::vector<int> decode(const std::string& text) {
        static const std::string digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        std::vector<int> result;
        int value = 0, shift = 0;
        for (const char c : text) {
            const auto digit = digits.find(c);
            if (digit == std::string::npos || shift > 25) return {};
            value |= int(digit & 31) << shift;
            shift += 5;
            if (digit & 32) continue;
            result.push_back(value & 1 ? -(value >> 1) : value >> 1);
            value = shift = 0;
        }
        return result;
    }
};

struct Bundle {
    std::string code;
    Positions positions;
    std::vector<std::string> files; // that it contains
};

/// Calls the esbuild that the user has installed.
class Bundler {
public:
    static bool isTypeScript(const fs::path& file) { return file.extension() == ".ts" || file.extension() == ".mts"; }

    /// Whether esbuild has to look for it in node_modules.
    static bool isPackage(const std::string& name) {
        return !name.empty() && name.rfind("./", 0) != 0 && name.rfind("../", 0) != 0 && name.find("://") == std::string::npos && !fs::path(name).is_absolute();
    }

    /// Looks next to the sketch, in the folders above, and then in PATH.
    static std::optional<fs::path> find(const fs::path& folder) {
#if defined(TARGET_WIN32)
        const std::vector<std::string> names { "esbuild.exe", "esbuild.cmd" };
        const char separator = ';';
#else
        const std::vector<std::string> names { "esbuild" };
        const char separator = ':';
#endif
        std::vector<fs::path> folders;
        for (const auto& parent : parents(folder)) folders.push_back(parent / "node_modules" / ".bin");
        const char* path = std::getenv("PATH");
        std::stringstream stream(path ? path : "");
        for (std::string entry; std::getline(stream, entry, separator);)
            if (!entry.empty()) folders.push_back(entry);
        std::error_code error;
        for (const auto& candidate : folders)
            for (const auto& name : names)
                if (fs::is_regular_file(candidate / name, error)) return candidate / name;
        return {};
    }

    /// npm writes these files, so they tell when a package was installed.
    static std::vector<fs::path> installations(const fs::path& folder) {
        std::vector<fs::path> result;
        for (const auto& parent : parents(folder)) result.push_back(parent / "node_modules" / ".package-lock.json");
        return result;
    }

    /// Explains what to do without esbuild. `package` is empty for TypeScript files.
    static std::string advice(const fs::path& folder, const std::string& package) {
        if (package.empty())
            return "TypeScript needs esbuild, which is not installed." + install(folder, "--save-dev esbuild");
        const auto name = nameOf(package);
        std::error_code error;
        for (const auto& parent : parents(folder))
            if (fs::exists(parent / "node_modules" / name, error))
                return "Packages in node_modules need esbuild, which is not installed." + install(folder, "--save-dev esbuild");
        return "Packages in node_modules need esbuild, which is not installed." + install(folder, name + " esbuild")
            + "\nOr import it from the web, which works without esbuild: \"https://esm.sh/" + package + "\""
            + "\nFiles need a path: \"./" + package + "\"";
    }

    /// `source` is the text of the sketch `file`, and `epilogue` is code to add at its end.
    static Bundle run(const fs::path& esbuild, const fs::path& file, const std::string& source, const std::string& epilogue) {
        const Folder temporary;
        const auto input = temporary.path / "in", output = temporary.path / "out.js", errors = temporary.path / "errors", meta = temporary.path / "meta";
        std::ofstream(input, std::ios::binary) << source << "\n" << epilogue;

        const auto folder = file.parent_path();
        // esbuild has no option for the folder in which it looks for imports.
#if defined(TARGET_WIN32)
        std::string command = "cd /d ";
#else
        std::string command = "cd ";
#endif
        command += quote(folder.string()) + " && " + quote(esbuild.string());
        for (const std::string& argument : std::vector<std::string> {
                 "--bundle", "--format=esm", "--target=es2020", "--platform=browser", "--main-fields=module,main",
                 "--resolve-extensions=.js,.mjs,.cjs,.ts,.mts,.json", "--external:https://*", "--external:http://*",
                 "--sourcemap=external", "--sources-content=false", "--charset=utf8", "--log-level=warning", "--color=false",
                 "--sourcefile=" + file.filename().string(), std::string("--loader=") + (isTypeScript(file) ? "ts" : "js"),
                 "--metafile=" + meta.string(), "--outfile=" + output.string() })
            command += " " + quote(argument);
        command += " < " + quote(input.string()) + " 2> " + quote(errors.string());
#if defined(TARGET_WIN32)
        command = "\"" + command + "\""; // cmd.exe removes the outer quotes
        const auto status = _wsystem(fs::u8path(command).c_str()); // names of folders can contain any character
#else
        const auto status = std::system(command.c_str());
#endif
        auto messages = read(errors);
        while (!messages.empty() && std::isspace(static_cast<unsigned char>(messages.back()))) messages.pop_back();
        if (status != 0) throw std::runtime_error("esbuild failed\n" + messages + hints(folder, messages));
        if (!messages.empty()) ofLogWarning("ofJsRuntime") << messages;

        Bundle result;
        result.code = read(output);
        result.positions = Positions(file.generic_string(), temporary.path, ofJson::parse(read(temporary.path / "out.js.map")));
        const auto inputs = ofJson::parse(read(meta)).at("inputs");
        for (auto entry = inputs.begin(); entry != inputs.end(); ++entry)
            result.files.push_back((folder / fs::u8path(entry.key())).lexically_normal().generic_string());
        return result;
    }

private:
    struct Folder {
        // Without links, because esbuild returns paths that start here.
        fs::path path = fs::canonical(fs::temp_directory_path()) / ("ofxChoc-" + std::to_string(std::random_device {}()) + std::to_string(std::random_device {}()));
        Folder() {
            if (!fs::create_directory(path)) throw std::runtime_error("Cannot create " + path.string());
        }
        Folder(const Folder&) = delete;
        ~Folder() {
            std::error_code error;
            fs::remove_all(path, error);
        }
    };

    static std::vector<fs::path> parents(fs::path folder) {
        std::vector<fs::path> result { folder };
        for (; folder.has_relative_path(); result.push_back(folder)) folder = folder.parent_path();
        return result;
    }

    /// `three` for `three/addons/x.js`, and `@scope/name` for `@scope/name/x.js`.
    static std::string nameOf(const std::string& package) {
        auto end = package.find('/');
        if (package[0] == '@' && end != std::string::npos) end = package.find('/', end + 1);
        return package.substr(0, end);
    }

    static std::string install(const fs::path& folder, const std::string& packages) {
        return "\nRun this in " + folder.string() + ":\n    npm install " + packages;
    }

    static std::string hints(const fs::path& folder, const std::string& messages) {
        if (messages.find("is built into node") != std::string::npos) return "\nPackages for Node do not work in ofJsRuntime.";
        const std::string start = "Could not resolve \"";
        std::vector<std::string> names;
        for (auto at = messages.find(start); at != std::string::npos; at = messages.find(start, at + 1)) {
            const auto begin = at + start.size();
            const auto name = messages.substr(begin, messages.find('"', begin) - begin);
            if (!name.empty() && isPackage(name) && std::find(names.begin(), names.end(), nameOf(name)) == names.end()) names.push_back(nameOf(name));
        }
        std::string packages;
        for (const auto& name : names) packages += (packages.empty() ? "" : " ") + name;
        return packages.empty() ? "" : install(folder, packages);
    }

    static std::string quote(const std::string& text) {
#if defined(TARGET_WIN32)
        return "\"" + text + "\"";
#else
        std::string result = "'";
        for (const char c : text) result += c == '\'' ? std::string("'\\''") : std::string(1, c);
        return result + "'";
#endif
    }

    static std::string read(const fs::path& file) {
        std::ifstream stream(file, std::ios::binary);
        return std::string(std::istreambuf_iterator<char>(stream), {});
    }
};

} // namespace ofxChocModules
