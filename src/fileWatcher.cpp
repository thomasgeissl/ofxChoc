#include "fileWatcher.h"
#include "../libs/choc/platform/choc_FileWatcher.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <map>
#include <vector>

namespace fs = std::filesystem;
using Clock = std::chrono::steady_clock;

namespace
{
    struct Stamp
    {
        fs::file_time_type time;
        uintmax_t size;
        bool operator==(const Stamp &other) const { return time == other.time && size == other.size; }
    };
    using Files = std::map<fs::path, Stamp>;

    void add(Files &files, const fs::path &path)
    {
        std::error_code error;
        if (!fs::is_regular_file(path, error)) return;
        const auto time = fs::last_write_time(path, error);
        if (error) return;
        const auto size = fs::file_size(path, error);
        if (!error) files[path] = {time, size};
    }

    Files scan(const fs::path &path)
    {
        Files files;
        std::error_code error;
        if (!fs::is_directory(path, error))
        {
            add(files, path);
            return files;
        }
        const auto options = fs::directory_options::skip_permission_denied;
        for (fs::recursive_directory_iterator it(path, options, error), end; !error && it != end; it.increment(error))
            add(files, it->path());
        return files;
    }

    fs::path normalized(const fs::path &path)
    {
        const auto result = fs::absolute(ofToDataPath(path, true)).lexically_normal();
        return result.has_filename() ? result : result.parent_path();
    }

    bool isAscii(const fs::path &path)
    {
        const auto text = path.u8string();
        return std::all_of(text.begin(), text.end(), [](auto c) { return static_cast<unsigned char>(c) < 128; });
    }

    /// CHOC only tells that something may have changed. Its events come from another thread, and on macOS
    /// they repeat earlier ones, so comparing the files decides what is reported.
    struct Watch
    {
        fs::path path;
        ofxChoc::FileWatcher::Callback callback;
        Files reported, latest;
        std::atomic<bool> signaled{false};
        bool settling = false;
        Clock::time_point checked = Clock::now();
        std::chrono::milliseconds interval{0}; // checks without a signal, 0 for none
        std::unique_ptr<choc::file::Watcher> watcher; // last, so that it stops before the rest is destroyed

        Watch(const fs::path &p, ofxChoc::FileWatcher::Callback c) : path(p), callback(std::move(c))
        {
            auto target = path;
#if defined(TARGET_OSX)
            // CHOC crashes if macOS reports a file whose name is not ASCII.
            reported = scan(path);
            if (!isAscii(path) || !std::all_of(reported.begin(), reported.end(), [](const auto &file) { return isAscii(file.first); }))
            {
                interval = std::chrono::milliseconds(250);
                return;
            }
#elif defined(TARGET_LINUX)
            // Linux watches the file itself instead of its name, so replacing it would end that.
            std::error_code error;
            if (!fs::is_directory(path, error)) target = path.parent_path();
            // CHOC does not notice files that are moved here from other folders.
            interval = std::chrono::milliseconds(1000);
#elif defined(TARGET_WIN32)
            // CHOC only compares times, which stay the same if a file changes twice within some milliseconds.
            interval = std::chrono::milliseconds(1000);
#endif
            watcher = std::make_unique<choc::file::Watcher>(target, [this](const choc::file::Watcher::Event &) { signaled = true; });
            reported = scan(path);
        }

        /// Returns what changed since the last call, once the files stay the same for a moment.
        std::vector<ofxChoc::FileChange> update()
        {
            const auto now = Clock::now();
            const auto elapsed = now - checked;
            if (elapsed < std::chrono::milliseconds(50)) return {};
            const bool due = interval.count() > 0 && elapsed >= interval;
            if (!signaled.exchange(false) && !settling && !due) return {};
            checked = now;
            auto files = scan(path);
            const bool settled = settling && files == latest;
            latest = std::move(files);
            settling = !settled && latest != reported;
            if (!settled) return {};

            std::vector<ofxChoc::FileChange> changes;
            for (const auto &[file, stamp] : reported)
                if (!latest.count(file)) changes.push_back({file, ofxChoc::FileChange::Removed});
            for (const auto &[file, stamp] : latest)
            {
                const auto old = reported.find(file);
                if (old == reported.end()) changes.push_back({file, ofxChoc::FileChange::Created});
                else if (!(old->second == stamp)) changes.push_back({file, ofxChoc::FileChange::Modified});
            }
            reported = latest;
            return changes;
        }
    };
}

namespace ofxChoc
{
    struct FileWatcher::Implementation
    {
        FileWatcher &owner;
        std::vector<std::shared_ptr<Watch>> watches;
        std::unique_ptr<of::priv::AbstractEventToken> listener;

        void remove(const fs::path &path)
        {
            watches.erase(std::remove_if(watches.begin(), watches.end(), [&](const auto &w) { return w->path == path; }), watches.end());
        }

        // Callbacks may add and remove watches.
        void update()
        {
            const auto current = watches;
            for (const auto &watch : current)
                for (auto &change : watch->update())
                {
                    if (std::find(watches.begin(), watches.end(), watch) == watches.end()) break;
                    if (watch->callback) watch->callback(change);
                    owner.changed.notify(&owner, change);
                }
        }
    };

    FileWatcher::FileWatcher() : _implementation(new Implementation{*this, {}, nullptr}) {}
    FileWatcher::~FileWatcher() = default;

    bool FileWatcher::watch(const fs::path &path, Callback callback)
    {
        const auto file = normalized(path);
        std::error_code error;
        if (path.empty() || !fs::is_directory(file.parent_path(), error))
        {
            ofLogError("ofxChoc::FileWatcher") << "Cannot watch " << file << ", because its folder does not exist";
            return false;
        }
        auto &self = *_implementation;
        self.remove(file);
        self.watches.push_back(std::make_shared<Watch>(file, std::move(callback)));
        if (!self.listener)
            self.listener = ofEvents().update.newListener([&self](ofEventArgs &) { self.update(); }, OF_EVENT_ORDER_BEFORE_APP);
        return true;
    }

    void FileWatcher::unwatch(const fs::path &path) { _implementation->remove(normalized(path)); }
    void FileWatcher::clear() { _implementation->watches.clear(); }
}
