#pragma once
#include "urlAccess.h"
#include <algorithm>
#include <atomic>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <future>
#include <iterator>
#include <map>
#include <memory>
#include <optional>
#include <set>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

// Modules from web addresses, see "Modules from the web" in tools/bindings/README.md.
namespace ofxChocModules {

namespace fs = std::filesystem;

struct Address {
    std::string origin, path, query; // https://host:port, /folder/file.js, ?key=value

    std::string text() const { return origin + path + query; }

    static bool isAddress(const std::string& text) {
        return text.rfind("https://", 0) == 0 || text.rfind("http://", 0) == 0;
    }

    static Address parse(std::string text) {
        text = text.substr(0, text.find('#'));
        const auto host = text.find("://") + 3;
        const auto end = std::min(text.find_first_of("/?", host), text.size());
        const auto query = std::min(text.find('?', end), text.size());
        Address result { text.substr(0, end), withoutDots(text.substr(end, query - end)), text.substr(query) };
        const auto name = result.origin.substr(host);
        const bool local = name == "localhost" || name.rfind("localhost:", 0) == 0 || name == "127.0.0.1" || name.rfind("127.0.0.1:", 0) == 0;
        if (name.empty() || name.find('@') != std::string::npos) throw std::runtime_error("Invalid address " + text);
        // Others could change the code on its way.
        if (text.rfind("https://", 0) != 0 && !local) throw std::runtime_error("Cannot import " + text + ", use https");
        return result;
    }

    /// Finds what a module at this address imports.
    Address follow(const std::string& name) const {
        if (isAddress(name)) return parse(name);
        if (name.rfind("//", 0) == 0) return parse(origin.substr(0, origin.find(':') + 1) + name);
        if (name.rfind("/", 0) == 0) return parse(origin + name);
        if (name.rfind("./", 0) == 0 || name.rfind("../", 0) == 0) return parse(origin + path.substr(0, path.rfind('/') + 1) + name);
        throw std::runtime_error("Cannot find module '" + name + "', imported by " + text());
    }

private:
    static std::string withoutDots(const std::string& path) {
        std::vector<std::string> parts;
        std::stringstream stream(path);
        std::string part;
        std::getline(stream, part, '/'); // before the first slash
        bool folder = true;
        while (std::getline(stream, part, '/')) {
            folder = part == "." || part == "..";
            if (part == ".." && !parts.empty()) parts.pop_back();
            else if (!folder) parts.push_back(part);
        }
        std::string result;
        for (const auto& p : parts) result += "/" + p;
        return folder || path.back() == '/' ? result + "/" : result;
    }
};

/// The texts after `from` and `import`. Can contain others from comments and strings.
/// `dynamic` adds those in `import("...")`.
inline std::vector<std::string> importsOf(const std::string& source, bool dynamic = false) {
    std::vector<std::string> result;
    for (const std::string word : { "from", "import" }) {
        for (auto at = source.find(word); at != std::string::npos; at = source.find(word, at + 1)) {
            auto start = source.find_first_not_of(" \t\r\n", at + word.size());
            if (dynamic && word == "import" && start != std::string::npos && source[start] == '(')
                start = source.find_first_not_of(" \t\r\n", start + 1);
            if (start == std::string::npos || (source[start] != '"' && source[start] != '\'')) continue;
            const auto end = source.find_first_of("\"'\n ", start + 1);
            if (end != std::string::npos && source[end] == source[start]) result.push_back(source.substr(start + 1, end - start - 1));
        }
    }
    return result;
}

/// Downloads modules once, and keeps them for later starts without internet.
class Web {
public:
    bool reload = false; // downloads everything again, once

    static std::string resolve(const std::string& importer, const std::string& name) {
        if (Address::isAddress(importer)) return Address::parse(importer).follow(name).text();
        auto address = Address::parse(name);
        // This server translates packages for older engines.
        if (address.origin == "https://esm.sh" && address.query.find("target=") == std::string::npos)
            address.query += (address.query.empty() ? "?" : "&") + std::string("target=es2020");
        return address.text();
    }

    std::string read(const std::string& address) {
        if (auto text = find(address)) return *text;
        if (!downloaded.count(address)) download(address);
        const auto job = downloaded.at(address);
        downloaded.erase(address);
        if (!job->error.empty()) throw std::runtime_error("Cannot load module " + address + ": " + job->error);
        return textOf(*job);
    }

    /// Forgets downloads that nothing has used.
    void clear() { downloaded.clear(); }

    /// Keeps a module that has turned out to be valid.
    void keep(const std::string& address, const std::string& source) {
        if (!loaded.insert(address).second && fs::exists(fileOf(address))) return;
        const auto file = fileOf(address);
        auto part = file;
        part += ".part";
        std::error_code error;
        fs::create_directories(file.parent_path(), error);
        std::ofstream stream(part, std::ios::binary);
        stream << source << signature(address);
        stream.close();
        if (stream) fs::rename(part, file, error);
        if (!stream || error) ofLogWarning("ofJsRuntime") << "Cannot keep " << address << " in " << folder().string();
    }

    static std::filesystem::path folder() {
        const auto variable = [](const char* name) { const char* value = std::getenv(name); return std::string(value ? value : ""); };
        if (const auto own = variable("OFXCHOC_MODULES"); !own.empty()) return own;
#if defined(TARGET_OSX)
        fs::path base = variable("HOME") + "/Library/Caches";
#elif defined(TARGET_WIN32)
        fs::path base = variable("LOCALAPPDATA");
#else
        fs::path base = variable("XDG_CACHE_HOME");
        if (base.empty()) base = variable("HOME") + "/.cache";
#endif
        return base / "ofxChoc" / "modules";
    }

private:
    std::set<std::string> loaded; // since the start
    std::map<std::string, ofxChocUrls::JobPointer> downloaded;

    static std::string textOf(const ofxChocUrls::Job& job) { return std::string(job.data->getData(), job.data->size()); }

    std::optional<std::string> find(const std::string& address) const {
        if (reload && !loaded.count(address)) return {};
        std::ifstream stream(fileOf(address), std::ios::binary);
        const std::string text { std::istreambuf_iterator<char>(stream), {} };
        const auto end = signature(address);
        if (!stream || text.size() < end.size() || text.compare(text.size() - end.size(), end.size(), end) != 0) return {};
        return text.substr(0, text.size() - end.size());
    }

    /// Also downloads what the module seems to import. The engine asks for one module at a time,
    /// which takes a minute for some packages.
    void download(const std::string& address) {
        std::vector<std::string> next { address };
        while (!next.empty()) {
            std::vector<ofxChocUrls::JobPointer> jobs;
            for (const auto& item : next) {
                ofLogNotice("ofJsRuntime") << "Downloading " << item;
                auto job = std::make_shared<ofxChocUrls::Job>();
                job->request.url = job->request.name = item;
                job->request.close = true;
                job->request.verbose = false;
                job->request.timeoutSeconds = 30;
                downloaded[item] = job;
                jobs.push_back(std::move(job));
            }
            std::atomic<size_t> index { 0 };
            std::vector<std::future<void>> threads;
            for (size_t i = 0; i < std::min<size_t>(jobs.size(), 8); ++i)
                threads.push_back(std::async(std::launch::async, [&] {
                    for (size_t n = index++; n < jobs.size(); n = index++) ofxChocUrls::perform(*jobs[n]);
                }));
            for (auto& thread : threads) thread.get();

            next.clear();
            for (const auto& job : jobs) {
                if (!job->error.empty()) continue;
                for (const auto& name : importsOf(textOf(*job))) {
                    try {
                        const auto found = resolve(job->request.url, name);
                        if (!downloaded.count(found) && !ofContains(next, found) && !find(found)) next.push_back(found);
                    } catch (const std::exception&) {} // the engine reports it, if it is an import
                }
            }
        }
    }

    /// At the end of the file, so that line numbers stay correct.
    static std::string signature(const std::string& address) { return "\n// " + address + "\n"; }

    static fs::path fileOf(const std::string& address) {
        uint64_t hash = 14695981039346656037ull; // FNV-1a, the same on all computers
        for (const unsigned char c : address) hash = (hash ^ c) * 1099511628211ull;
        std::ostringstream name;
        name << std::hex << hash << ".js";
        return folder() / name.str();
    }
};

} // namespace ofxChocModules
