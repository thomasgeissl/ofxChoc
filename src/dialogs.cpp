#include "dialogs.h"
#include "../libs/tinyfiledialogs/tinyfiledialogs.h"
#include <algorithm>
#include <cstdio>
#include <deque>
#include <mutex>
#include <thread>

namespace fs = std::filesystem;
using ofxChoc::FileDialogOptions;
using ofxChoc::MessageOptions;

namespace
{
    // tinyfiledialogs writes texts into command lines, with a fixed buffer of 1024 bytes for files.
    // It refuses quotes, but not other special characters. So this file makes texts safe and short.
    constexpr size_t maxTitle = 120, maxFolder = 280, maxName = 80, maxFilters = 120, maxDescription = 40, maxDefaultText = 300;

    enum class Backend
    {
        AppleScript,
        Windows,
        Zenity,
        OtherShell // kdialog, Python and others on Linux
    };

    /// Replaces characters that have a meaning in commands by similar ones. A maximum of 0 means any length.
    std::string safe(const std::string &text, Backend backend, size_t maximum = 0, bool lines = false)
    {
        const bool shell = backend == Backend::Zenity || backend == Backend::OtherShell;
        std::string result;
        for (size_t i = 0; i < text.size();)
        {
            const auto c = static_cast<unsigned char>(text[i]);
            size_t length = 1; // keeps the bytes of UTF-8 characters together
            while (c >= 0xc0 && i + length < text.size() && (static_cast<unsigned char>(text[i + length]) & 0xc0) == 0x80) ++length;
            std::string part = text.substr(i, length);
            i += length;
            if (c == '\'') part = "\u2019";
            else if (c == '"') part = "\u201d";
            else if (c == '`') part = "\u2018";
            else if (c == '$' && shell) part = "\uff04";
            else if (c == '\\' && shell) part = "\uff3c";
            else if (c == '\\' && backend == Backend::AppleScript) part = "\\\\";
            else if ((c < 32 && !(c == '\n' && lines)) || c == 127) part = " ";
            if (maximum && result.size() + part.size() > maximum) break;
            result += part;
        }
        return result;
    }

    std::string safeTitle(const std::string &title, Backend backend)
    {
        auto result = safe(title, backend, maxTitle);
        return result == "tinyfd_query" ? result + " " : result; // has a special meaning
    }

    /// For text that is an own argument of a command.
    std::string safeText(const std::string &text, Backend backend, size_t maximum = 0, bool lines = false)
    {
        auto result = safe(text, backend, maximum, lines);
        // Would be an option of the command
        if (backend == Backend::OtherShell && !result.empty() && result[0] == '-') result.insert(0, " ");
        return result;
    }

    std::string utf8(const fs::path &path)
    {
        const auto text = path.u8string();
        return {text.begin(), text.end()};
    }

    fs::path fromUtf8(const char *text)
    {
        const std::string bytes = text;
        return fs::path(std::u8string(bytes.begin(), bytes.end()));
    }

    /// The existing folder next to the wanted one that can be part of a command.
    fs::path usableFolder(fs::path folder, Backend backend)
    {
        std::error_code error;
        const auto usable = [&] {
            const auto text = utf8(folder);
            return text.size() <= maxFolder && text == safe(text, backend) && fs::is_directory(folder, error);
        };
        while (!usable())
        {
            if (!folder.has_relative_path()) return {};
            folder = folder.parent_path();
        }
        return folder;
    }

    /// Folders end with a separator. The name of a file remains only if it can be used.
    std::string defaultPath(const fs::path &path, Backend backend, bool saving)
    {
        // The library puts the last folder into commands of kdialog if there is no path. It may contain anything.
        if (path.empty()) return backend == Backend::OtherShell ? defaultPath(ofFilePath::getUserHomeDir(), backend, false) : "";
        std::error_code error;
        const bool isFolder = !path.has_filename() || fs::is_directory(path, error);
        const auto wanted = isFolder ? path : path.parent_path();
        const auto folder = usableFolder(wanted, backend);
        auto result = folder.empty() ? std::string("/") : utf8(folder / "");
        if (isFolder) return result;
        const auto name = utf8(path.filename());
        const auto safeName = safe(name, backend, maxName);
        if (saving || (safeName == name && folder == wanted && fs::exists(path, error))) result += safeName;
        return result;
    }

    /// Accepts png, .png and *.png.
    std::vector<std::string> patterns(const std::vector<std::string> &filters)
    {
        std::vector<std::string> result;
        size_t size = 0;
        for (const auto &filter : filters)
        {
            if (filter == "*" || filter == "*.*") return {};
            auto extension = filter;
            if (extension.rfind("*.", 0) == 0) extension.erase(0, 2);
            else if (extension.rfind(".", 0) == 0) extension.erase(0, 1);
            const auto valid = [](unsigned char c) { return c < 128 && (std::isalnum(c) || c == '_' || c == '-' || c == '+' || c == '.'); };
            if (extension.empty() || !std::all_of(extension.begin(), extension.end(), valid) || extension.front() == '.' || extension.back() == '.')
                throw std::invalid_argument("Not a file extension: " + filter);
            result.push_back("*." + extension);
            size += result.back().size() + 3;
        }
        if (size > maxFilters) throw std::invalid_argument("Too many filters");
        return result;
    }

    /// Asks the library which program shows a dialog. Without one it would read from the terminal.
    template <typename Query>
    std::optional<Backend> findBackend(Query &&query)
    {
        // The question for messages comes first, because others may open a message if there is no program.
        if (!tinyfd_messageBox("tinyfd_query", "", "ok", "info", 1) || !query("tinyfd_query"))
        {
#ifdef TARGET_LINUX
            ofLogError("ofxChoc::Dialogs") << "No program for dialogs found. Install zenity or kdialog.";
#else
            ofLogError("ofxChoc::Dialogs") << "Dialogs need a graphical desktop.";
#endif
            return {};
        }
        const std::string name = tinyfd_response;
        if (name == "applescript") return Backend::AppleScript;
        if (name.rfind("windows", 0) == 0) return Backend::Windows;
        return name == "zenity" ? Backend::Zenity : Backend::OtherShell;
    }

    // ── Dialogs, called by the worker ────────────────────────────────────────

    enum class FileDialog
    {
        Open,
        OpenSeveral,
        Save
    };

    std::vector<fs::path> showFileDialog(const FileDialogOptions &options, FileDialog type)
    {
        const bool saving = type == FileDialog::Save;
        const auto show = [&](const char *title, const char *path = nullptr, const std::vector<const char *> &filters = {}, const char *description = nullptr) {
            const auto *list = filters.empty() ? nullptr : filters.data();
            return saving ? tinyfd_saveFileDialog(title, path, int(filters.size()), list, description)
                          : tinyfd_openFileDialog(title, path, int(filters.size()), list, description, type == FileDialog::OpenSeveral);
        };
        const auto backend = findBackend(show);
        if (!backend) return {};
        auto filters = options.filters;
        if (*backend == Backend::AppleScript)
            for (auto &filter : filters) filter = "*" + filter.substr(filter.rfind('.')); // knows only the last part
        std::vector<const char *> list;
        for (const auto &filter : filters) list.push_back(filter.c_str());
        auto description = safe(options.description, *backend, maxDescription);
        std::replace(description.begin(), description.end(), '|', ' '); // separates it from the filters
        const char *answer = show(safeTitle(options.title, *backend).c_str(), defaultPath(options.defaultPath, *backend, saving).c_str(), list, description.c_str());
        if (!answer || !*answer) return {};
        if (type != FileDialog::OpenSeveral) return {fromUtf8(answer)};
        std::vector<fs::path> result;
        for (const auto &path : ofSplitString(answer, "|", true)) result.push_back(fromUtf8(path.c_str()));
        return result;
    }

    std::optional<fs::path> showFolderDialog(const FileDialogOptions &options)
    {
        const auto backend = findBackend([](const char *title) { return tinyfd_selectFolderDialog(title, nullptr); });
        if (!backend) return {};
        const char *answer = tinyfd_selectFolderDialog(safeTitle(options.title, *backend).c_str(), defaultPath(options.defaultPath, *backend, false).c_str());
        if (!answer || !*answer) return {};
        return fromUtf8(answer);
    }

    std::optional<ofColor> showColorDialog(ofColor color, const std::string &title)
    {
        unsigned char rgb[] = {color.r, color.g, color.b};
        const auto backend = findBackend([&](const char *query) { return tinyfd_colorChooser(query, nullptr, rgb, rgb); });
        if (!backend) return {};
#ifdef TARGET_OSX
        if (*backend == Backend::AppleScript)
        {
            // The library opens the dialog inside of the active application, which stops this one.
            const auto script = "osascript -e 'try' -e 'set {r, g, b} to choose color default color {" + ofToString(color.r * 257) + ", "
                + ofToString(color.g * 257) + ", " + ofToString(color.b * 257) + "}' -e 'return \"\" & r & \" \" & g & \" \" & b' "
                + "-e 'on error number -128' -e 'end try'";
            FILE *output = popen(script.c_str(), "r");
            if (!output) return {};
            int values[3];
            const bool ok = std::fscanf(output, "%d %d %d", &values[0], &values[1], &values[2]) == 3;
            pclose(output);
            if (!ok) return {};
            for (int i = 0; i < 3; ++i) color[i] = static_cast<unsigned char>(std::clamp((values[i] + 128) / 257, 0, 255));
            return color;
        }
#endif
        if (!tinyfd_colorChooser(safeTitle(title, *backend).c_str(), nullptr, rgb, rgb)) return {};
        return ofColor(rgb[0], rgb[1], rgb[2], color.a);
    }

    bool showMessage(std::string text, const MessageOptions &options, const char *type)
    {
        const auto backend = findBackend([](const char *title) { return tinyfd_messageBox(title, "", "ok", "info", 1); });
        if (!backend) return false;
        text = safeText(text, *backend, 0, true);
        if (*backend == Backend::Zenity)
        {
            // Zenity reads markup and shows nothing if it is not valid.
            ofStringReplace(text, "&", "&amp;");
            ofStringReplace(text, "<", "&lt;");
        }
        const char *icons[] = {"info", "warning", "error", "question"};
        return tinyfd_messageBox(safeTitle(options.title, *backend).c_str(), text.c_str(), type, icons[options.icon], 1) == 1;
    }

    std::optional<std::string> showPrompt(const std::string &text, const std::string &defaultText, const std::string &title)
    {
        const auto backend = findBackend([](const char *query) { return tinyfd_inputBox(query, "", ""); });
        if (!backend) return {};
        const auto shown = safeText(defaultText, *backend, maxDefaultText);
        const char *answer = tinyfd_inputBox(safeTitle(title, *backend).c_str(), safeText(text, *backend, 0, true).c_str(), shown.c_str());
        if (!answer) return {};
        // AppleScript shows one of two backslashes
        auto visible = shown;
        if (*backend == Backend::AppleScript) ofStringReplace(visible, "\\\\", "\\");
        // Replaced characters must not change a text that the user has accepted.
        if (answer == visible && shown == safeText(defaultText, *backend)) return defaultText;
        return answer;
    }

    // ── Queue ────────────────────────────────────────────────────────────────

    /// Belongs to a Dialogs object. Dialogs whose owner is gone are dropped.
    struct Results
    {
        std::mutex mutex;
        std::vector<std::function<void()>> finished;
    };

    using Show = std::function<std::function<void()>()>; // returns what to do on the main thread

    /// The library can show only one dialog at a time.
    struct Worker
    {
        void add(const std::shared_ptr<Results> &owner, Show show)
        {
            std::lock_guard<std::mutex> lock(_mutex);
            _waiting.push_back({owner, std::move(show)});
            if (_running) return;
            std::thread([this] { run(); }).detach();
            _running = true;
        }

    private:
        struct Job
        {
            std::weak_ptr<Results> owner;
            Show show;
        };
        std::mutex _mutex;
        std::deque<Job> _waiting;
        bool _running = false;

        void run()
        {
            std::unique_lock<std::mutex> lock(_mutex);
            while (!_waiting.empty())
            {
                const auto job = std::move(_waiting.front());
                _waiting.pop_front();
                lock.unlock();
                if (!job.owner.expired())
                {
                    auto finish = job.show();
                    if (const auto owner = job.owner.lock())
                    {
                        std::lock_guard<std::mutex> ownerLock(owner->mutex);
                        owner->finished.push_back(std::move(finish));
                    }
                }
                lock.lock();
            }
            _running = false;
        }
    };

    Worker &worker()
    {
        // Never destroyed, because a dialog may still be open when the application closes.
        static auto &worker = *new Worker;
        return worker;
    }
}

namespace ofxChoc
{
    struct Dialogs::Implementation
    {
        std::shared_ptr<Results> results = std::make_shared<Results>();
        ofEventListener listener;
        bool listening = false;

        /// Shows a dialog on the worker and gives its result to the callback on the main thread.
        template <typename Function, typename Callback>
        void add(Function function, Callback callback)
        {
            if (!listening) listener = ofEvents().update.newListener([this](ofEventArgs &) { update(); });
            listening = true;
            // Destroyed on the main thread, like the objects that it may contain
            auto shared = std::make_shared<Callback>(std::move(callback));
            callbacks.push_back(shared);
            worker().add(results, [function = std::move(function), weak = std::weak_ptr<Callback>(shared)]() -> std::function<void()> {
                decltype(function()) result {};
                try
                {
                    result = function();
                }
                catch (const std::exception &e)
                {
                    ofLogError("ofxChoc::Dialogs") << e.what();
                }
                return [weak, result = std::move(result)] {
                    const auto callback = weak.lock();
                    if (callback && *callback) (*callback)(result);
                };
            });
        }

        void clear()
        {
            results = std::make_shared<Results>();
            callbacks.clear();
        }

    private:
        std::deque<std::shared_ptr<void>> callbacks; // in the order of the results

        void update()
        {
            // A callback may clear or destroy this object.
            const std::weak_ptr<Results> owner = results;
            std::vector<std::function<void()>> finished;
            {
                std::lock_guard<std::mutex> lock(results->mutex);
                finished.swap(results->finished);
            }
            for (const auto &finish : finished)
            {
                if (owner.expired()) return;
                const auto callback = callbacks.front();
                callbacks.pop_front();
                finish();
            }
        }
    };

    Dialogs::Dialogs() : _implementation(std::make_unique<Implementation>()) {}
    Dialogs::~Dialogs() = default;

    static FileDialogOptions prepare(FileDialogOptions options)
    {
        options.filters = patterns(options.filters);
        if (!options.defaultPath.empty()) options.defaultPath = fs::path(ofToDataPath(options.defaultPath, true)).lexically_normal();
        return options;
    }

    static std::optional<fs::path> first(const std::vector<fs::path> &paths)
    {
        if (paths.empty()) return {};
        return paths.front();
    }

    void Dialogs::openFile(FileDialogOptions options, PathCallback callback)
    {
        _implementation->add([options = prepare(std::move(options))] { return first(showFileDialog(options, FileDialog::Open)); }, std::move(callback));
    }

    void Dialogs::openFiles(FileDialogOptions options, std::function<void(const std::vector<fs::path> &)> callback)
    {
        _implementation->add([options = prepare(std::move(options))] { return showFileDialog(options, FileDialog::OpenSeveral); }, std::move(callback));
    }

    void Dialogs::saveFile(FileDialogOptions options, PathCallback callback)
    {
        _implementation->add([options = prepare(std::move(options))] { return first(showFileDialog(options, FileDialog::Save)); }, std::move(callback));
    }

    void Dialogs::openFolder(FileDialogOptions options, PathCallback callback)
    {
        options.filters.clear();
        _implementation->add([options = prepare(std::move(options))] { return showFolderDialog(options); }, std::move(callback));
    }

    void Dialogs::pickColor(const ofColor &color, ColorCallback callback, const std::string &title)
    {
        _implementation->add([color, title] { return showColorDialog(color, title); }, std::move(callback));
    }

    void Dialogs::message(const std::string &text, std::function<void()> callback, MessageOptions options)
    {
        const std::function<void(bool)> finish = [callback = std::move(callback)](bool) { if (callback) callback(); };
        _implementation->add([text, options] { return showMessage(text, options, "ok"); }, finish);
    }

    void Dialogs::confirm(const std::string &text, std::function<void(bool)> callback, MessageOptions options)
    {
        _implementation->add([text, options] { return showMessage(text, options, "yesno"); }, std::move(callback));
    }

    void Dialogs::prompt(const std::string &text, const std::string &defaultText, TextCallback callback, const std::string &title)
    {
        _implementation->add([text, defaultText, title] { return showPrompt(text, defaultText, title); }, std::move(callback));
    }

    void Dialogs::clear() { _implementation->clear(); }
}
