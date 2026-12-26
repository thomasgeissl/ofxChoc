#pragma once
#include "ofMain.h"
#include <algorithm>
#include <memory>
#include <string>
#include <vector>

// Files and folders for scripts. The native classes can overwrite or remove files unasked,
// see "Files and folders" in tools/bindings/README.md.
namespace ofxChocFiles {

namespace fs = of::filesystem;

inline fs::path withoutSlash(const fs::path& path) {
    return path.has_filename() ? path : path.parent_path();
}

/// Also true for links without a target.
inline bool present(const fs::path& path) {
    return !path.empty() && fs::exists(fs::symlink_status(withoutSlash(path)));
}

/// Resolves the folders around a file or folder, but keeps its own name.
inline fs::path named(const fs::path& path) {
    const auto p = withoutSlash(path.is_absolute() ? path : fs::current_path() / path);
    if (p.filename() == "." || p.filename() == ".." || !p.has_filename()) return withoutSlash(fs::weakly_canonical(p));
    return fs::weakly_canonical(p.parent_path()) / p.filename();
}

/// The place of a file or folder. A link stands for itself, not for its target.
inline fs::path location(const fs::path& path) {
    const auto p = named(path);
    return fs::is_symlink(p) ? p : withoutSlash(fs::weakly_canonical(p)); // finds the case of the name
}

/// Returns an absolute path and keeps a slash at the end.
inline fs::path fromCurrent(const fs::path& path) {
    if (path.empty() || path.is_absolute()) return path;
    return path.has_filename() ? named(path) : named(path) / "";
}

/// Like ofToDataPathFS(), which would replace absolute links by their targets.
inline fs::path resolve(const fs::path& path, bool relativeToData = true) {
    return fromCurrent(relativeToData && !path.is_absolute() ? ofToDataPathFS(path) : path);
}

inline bool contains(const fs::path& folder, const fs::path& path) {
    return std::mismatch(folder.begin(), folder.end(), path.begin(), path.end()).first == folder.end();
}

/// The data folder and the folders around it must not disappear.
inline bool isProtected(const fs::path& place) {
    const auto data = resolve("");
    return contains(place, location(data.empty() ? fs::current_path() : data));
}

inline bool problem(const std::string& message, const fs::path& path) {
    ofLogError("ofxChoc") << message << ": " << ofPathToString(path);
    return false;
}

inline bool createFolder(const fs::path& path, bool recursive) {
    if (path.empty()) return false;
    const auto p = withoutSlash(path);
    std::error_code error;
    recursive ? fs::create_directories(p, error) : fs::create_directory(p, error);
    return fs::is_directory(p, error) || problem("Cannot create folder", path);
}

inline bool createEnclosingDirectory(const fs::path& path, bool relativeToData = true, bool recursive = true) {
    return !path.empty() && createFolder(resolve(path, relativeToData).parent_path(), recursive);
}

inline bool remove(const fs::path& path, bool recursive) {
    try {
        if (!present(path)) return problem("Cannot remove missing file", path);
        const auto place = location(path);
        if (isProtected(place)) return problem("Refusing to remove the data folder", path);
        return recursive ? fs::remove_all(place) > 0 : fs::remove(place);
    } catch (const std::exception& e) {
        return problem(e.what(), path);
    }
}

/// Copy or move a file or folder. Returns its new place, or an empty path on failure.
inline fs::path transfer(const fs::path& from, const fs::path& to, bool overwrite, bool move) {
    const auto refuse = [&](const std::string& reason) {
        problem(std::string("Cannot ") + (move ? "move" : "copy") + " to " + ofPathToString(to) + ", " + reason, from);
        return fs::path();
    };
    try {
        if (from.empty() || !fs::exists(from)) return refuse("the source does not exist");
        if (to.empty()) return refuse("the destination is empty");
        const auto source = location(from);
        const bool folder = fs::is_directory(source);
        auto target = location(to);
        if (!folder && (fs::is_directory(target) || !to.has_filename())) target = location(target / source.filename());
        if (move && isProtected(source)) return refuse("it contains the data folder");

        if (fs::exists(target) && fs::equivalent(source, target)) {
            // On most Macs and PCs, "a.txt" and "A.txt" are the same file.
            const auto name = withoutSlash(to).filename();
            if (!move || source != target || name == source.filename() || ofToLower(name.string()) != ofToLower(source.filename().string()))
                return refuse("source and destination are the same");
            fs::rename(source, source.parent_path() / name);
            return source.parent_path() / name;
        }
        if (folder && (contains(source, target) || contains(target, source))) return refuse("one folder contains the other");
        if (present(target)) {
            if (!overwrite) return refuse("the destination exists");
            if (folder != fs::is_directory(target)) return refuse("a file and a folder cannot replace each other");
            if (folder && isProtected(target)) return refuse("the destination contains the data folder");
            if (folder || fs::is_symlink(target)) fs::remove_all(target);
        }
        fs::create_directories(target.parent_path());
        if (move) {
            std::error_code error;
            fs::rename(source, target, error);
            if (!error) return target;
            if (error != std::errc::cross_device_link) return refuse(error.message());
        }
        if (folder) fs::copy(source, target, fs::copy_options::recursive);
        else fs::copy_file(source, target, fs::copy_options::overwrite_existing);
        if (move) fs::remove_all(source);
        return target;
    } catch (const std::exception& e) {
        return refuse(e.what());
    }
}

struct File : ofFile {
    File() = default;
    File(const fs::path& path, Mode mode = ReadOnly, bool binary = true) { open(path, mode, binary); }

    /// The native functions return true for a missing file.
    bool open(const fs::path& path, Mode mode = ReadOnly, bool binary = true) { return start(resolve(path), mode, binary); }
    bool openFromCWD(const fs::path& path, Mode mode = ReadOnly, bool binary = true) { return start(fromCurrent(path), mode, binary); }

    bool changeMode(Mode mode, bool binary = true) {
        // Opening again for writing would empty the file.
        if (mode == current && (mode == Reference || is_open())) return !pathFS().empty();
        return start(pathFS(), mode, binary);
    }

    bool create() {
        const auto path = pathFS();
        const auto mode = current;
        close();
        return createEmpty(path) && start(path, mode, binaryMode);
    }
    bool create(const fs::path& path) { return createEmpty(resolve(path)); }

    /// Reads from the current position to the end.
    bool read(ofBuffer& buffer) {
        if (!prepare(ReadOnly)) return false;
        buffer.set(*this, 65536);
        const bool ok = !bad();
        clear();
        return ok;
    }

    bool readLine(std::string& line) {
        if (!prepare(ReadOnly) || !std::getline(*this, line)) return false;
        if (!line.empty() && line.back() == '\r') line.pop_back();
        return true;
    }

    bool write(const ofBuffer& buffer) {
        if (!prepare(WriteOnly)) return problem("File is not open for writing", pathFS());
        std::fstream::write(buffer.getData(), std::streamsize(buffer.size()));
        // A full disk is only noticed here.
        flush();
        return good() || problem("Cannot write file", pathFS());
    }

    std::string getEnclosingDirectory() const { return ofFilePath::addTrailingSlash(pathFS().parent_path()); }

    // The native functions read uninitialized memory if the file is missing.
    bool canRead() const { return exists() && ofFile::canRead(); }
    bool canWrite() const { return exists() && ofFile::canWrite(); }
    bool canExecute() const { return exists() && ofFile::canExecute(); }

    uint64_t getSize() const {
        std::error_code error;
        return fs::is_regular_file(pathFS(), error) ? uint64_t(fs::file_size(pathFS())) : 0;
    }

    bool copyTo(const fs::path& path, bool relativeToData = true, bool overwrite = false) const {
        return !transfer(pathFS(), path.empty() ? path : resolve(path, relativeToData), overwrite, false).empty();
    }

    /// The file is only a reference afterwards, because opening it again for writing would empty it.
    bool moveTo(const fs::path& path, bool relativeToData = true, bool overwrite = false) {
        start(pathFS(), Reference, true);
        const auto place = transfer(pathFS(), path.empty() ? path : resolve(path, relativeToData), overwrite, true);
        return !place.empty() && start(place, Reference, true);
    }
    bool renameTo(const fs::path& path, bool relativeToData = true, bool overwrite = false) {
        return moveTo(path, relativeToData, overwrite);
    }

    bool remove(bool recursive = false) {
        start(pathFS(), Reference, true);
        return ofxChocFiles::remove(pathFS(), recursive);
    }

    static bool copyFromTo(const fs::path& from, const fs::path& to, bool relativeToData = true, bool overwrite = false) {
        return !from.empty() && File(resolve(from, relativeToData), Reference).copyTo(to, relativeToData, overwrite);
    }
    static bool moveFromTo(const fs::path& from, const fs::path& to, bool relativeToData = true, bool overwrite = false) {
        return !from.empty() && File(resolve(from, relativeToData), Reference).moveTo(to, relativeToData, overwrite);
    }
    static bool removeFile(const fs::path& path, bool relativeToData = true) {
        return !path.empty() && ofxChocFiles::remove(resolve(path, relativeToData), false);
    }

private:
    Mode current = Reference;
    bool binaryMode = true;

    static bool createEmpty(const fs::path& path) {
        return !path.empty() && File().openFromCWD(path, WriteOnly);
    }

    bool start(fs::path path, Mode mode, bool binary) {
        close();
        clear();
        current = mode;
        binaryMode = binary;
        if (path.empty()) {
            current = Reference;
            return false;
        }
        ofFile::openFromCWD(path, mode, binary);
        return mode == Reference || is_open();
    }

    bool prepare(Mode purpose) {
        const bool allowed = current == ReadWrite || current == purpose || (purpose == WriteOnly && current == Append);
        if (!is_open() || !allowed) return false;
        clear();
        // Streams need this between reading and writing.
        if (current == ReadWrite) rdbuf()->pubseekoff(0, std::ios::cur);
        return true;
    }
};

struct Directory : ofDirectory {
    Directory() = default;
    Directory(const fs::path& path) { open(path); }

    void open(const fs::path& path) { set(path, resolve(path)); }
    void openFromCWD(const fs::path& path) { set(path, fromCurrent(path)); }
    void close() { set({}, {}); }
    void reset() { close(); }

    bool create(bool recursive = false) { return createFolder(path(), recursive); }
    bool exists() const { return !path().empty() && ofDirectory::exists(); }
    bool isDirectory() const { return exists() && ofDirectory::isDirectory(); }
    std::string getAbsolutePath() const { return path().empty() ? "" : ofDirectory::getAbsolutePath(); }
    bool canRead() const { return self().canRead(); }
    bool canWrite() const { return self().canWrite(); }
    bool canExecute() const { return self().canExecute(); }
    bool isHidden() const { return self().isHidden(); }
    void setWriteable(bool flag = true) { self().setWriteable(flag); }
    void setReadable(bool flag = true) { self().setReadable(flag); }
    void setExecutable(bool flag = true) { self().setExecutable(flag); }

    bool copyTo(const fs::path& path, bool relativeToData = true, bool overwrite = false) const {
        return isFolder() && self().copyTo(path, relativeToData, overwrite);
    }
    bool moveTo(const fs::path& path, bool relativeToData = true, bool overwrite = false) {
        auto file = self();
        if (!isFolder() || !file.moveTo(path, relativeToData, overwrite)) return false;
        openFromCWD(file.pathFS());
        return true;
    }
    bool renameTo(const fs::path& path, bool relativeToData = true, bool overwrite = false) {
        return moveTo(path, relativeToData, overwrite);
    }
    bool remove(bool recursive) { return isFolder() && ofxChocFiles::remove(path(), recursive); }

    void setShowHidden(bool show) { showHidden = show; }
    bool getShowHidden() const { return showHidden; }
    void allowExt(const std::string& extension) {
        extensions.push_back(ofToLower(extension.substr(extension.rfind('.', 0) == 0 ? 1 : 0)));
    }

    size_t listDir(const fs::path& path) {
        open(path);
        return listDir();
    }
    size_t listDir() {
        entries.clear();
        listed = true;
        if (!isFolder()) return 0;
        for (const auto& entry : fs::directory_iterator(fs::path(path()))) {
            File file(entry.path(), ofFile::Reference);
            if (!showHidden && file.isHidden()) continue;
            if (extensions.empty() || ofContains(extensions, std::string("*")) || ofContains(extensions, ofToLower(file.getExtension())))
                entries.push_back(entry.path());
        }
        return entries.size();
    }

    std::string getOriginalDirectory() const { return ofPathToString(original); }
    std::string getName(size_t position) const { return ofPathToString(entries.at(position).filename()); }
    std::string getPath(size_t position) const { return ofPathToString(original / entries.at(position).filename()); }
    std::shared_ptr<File> getFile(size_t position, ofFile::Mode mode = ofFile::Reference, bool binary = true) const {
        return std::make_shared<File>(entries.at(position), mode, binary);
    }
    std::vector<std::shared_ptr<File>> getFiles() {
        if (!listed && !path().empty()) listDir();
        std::vector<std::shared_ptr<File>> files;
        for (size_t i = 0; i < entries.size(); ++i) files.push_back(getFile(i));
        return files;
    }
    size_t size() const { return entries.size(); }

    void sort(SortMode mode = SORT_NATURAL) {
        if (mode == SORT_BY_DATE) return sortByDate();
        if (!listed && !path().empty()) listDir();
        std::sort(entries.begin(), entries.end(), [mode](const fs::path& a, const fs::path& b) {
            const auto x = ofPathToString(a.filename()), y = ofPathToString(b.filename());
            return mode == SORT_NATURAL ? naturalLess(x, y) : x < y;
        });
    }

    void sortByDate() {
        sort(SORT_NATURAL);
        std::vector<std::pair<fs::file_time_type, fs::path>> dates;
        for (const auto& path : entries) {
            std::error_code error;
            auto time = fs::last_write_time(path, error);
            dates.emplace_back(error ? fs::file_time_type::min() : time, path);
        }
        std::stable_sort(dates.begin(), dates.end(), [](const auto& a, const auto& b) { return a.first < b.first; });
        for (size_t i = 0; i < dates.size(); ++i) entries[i] = dates[i].second;
    }

    Directory getSorted() const {
        auto sorted = *this;
        sorted.listDir();
        sorted.sort();
        return sorted;
    }

    static bool createDirectory(const fs::path& path, bool relativeToData = true, bool recursive = false) {
        return !path.empty() && createFolder(resolve(path, relativeToData), recursive);
    }
    static bool isDirectoryEmpty(const fs::path& path, bool relativeToData = true) {
        const auto folder = resolve(path, relativeToData);
        return !folder.empty() && fs::is_directory(folder) && fs::directory_iterator(folder) == fs::directory_iterator();
    }
    static bool doesDirectoryExist(const fs::path& path, bool relativeToData = true) {
        const auto folder = resolve(path, relativeToData);
        return !folder.empty() && fs::is_directory(folder);
    }
    static bool removeDirectory(const fs::path& path, bool deleteIfNotEmpty, bool relativeToData = true) {
        return !path.empty() && Directory(resolve(path, relativeToData)).remove(deleteIfNotEmpty);
    }

private:
    fs::path original;
    std::vector<fs::path> entries;
    std::vector<std::string> extensions;
    bool showHidden = false;
    bool listed = false;

    void set(const fs::path& name, const fs::path& place) {
        ofDirectory::openFromCWD(place);
        original = ofFilePath::getPathForDirectoryFS(name);
        entries.clear();
        listed = false;
    }

    bool isFolder() const { return isDirectory() || problem("Not a folder", path()); }

    File self() const { return File(withoutSlash(path()), ofFile::Reference); }

    /// "frame2" comes before "frame10". The native function only does this for pure numbers.
    static bool naturalLess(const std::string& a, const std::string& b) {
        const auto digit = [](char c) { return c >= '0' && c <= '9'; };
        size_t i = 0, j = 0;
        while (i < a.size() && j < b.size()) {
            if (digit(a[i]) && digit(b[j])) {
                while (i < a.size() && a[i] == '0') ++i;
                while (j < b.size() && b[j] == '0') ++j;
                const size_t x = i, y = j;
                while (i < a.size() && digit(a[i])) ++i;
                while (j < b.size() && digit(b[j])) ++j;
                if (i - x != j - y) return i - x < j - y;
                if (const int order = a.compare(x, i - x, b, y, j - y)) return order < 0;
            } else {
                if (a[i] != b[j]) return static_cast<unsigned char>(a[i]) < static_cast<unsigned char>(b[j]);
                ++i;
                ++j;
            }
        }
        const bool endA = i == a.size(), endB = j == b.size();
        return endA != endB ? endA : a < b;
    }
};

} // namespace ofxChocFiles
