#pragma once
#include "ofMain.h"
#include <filesystem>
#include <functional>
#include <memory>

namespace ofxChoc
{
    struct FileChange
    {
        enum Type
        {
            Created,
            Modified,
            Removed
        };
        std::filesystem::path path; // absolute
        Type type;
    };

    /// Reports changes of files and folders on the main thread, before ofApp::update().
    ///
    /// Saving a file is one change, also if the editor replaces it. Renaming is Removed and Created.
    class FileWatcher
    {
    public:
        FileWatcher();
        ~FileWatcher();
        FileWatcher(const FileWatcher &) = delete;
        FileWatcher &operator=(const FileWatcher &) = delete;

        using Callback = std::function<void(const FileChange &)>;

        /// Watches a file, or all files in a folder and its subfolders. Relative paths start in the data folder.
        /// The path may be missing, but not the folder that contains it: then this returns false.
        /// Call this in or after ofApp::setup(). Watching a path again replaces its callback.
        bool watch(const std::filesystem::path &path, Callback callback = nullptr);
        void unwatch(const std::filesystem::path &path);
        void clear();

        /// Notified for all watched paths, after their callbacks.
        ofEvent<FileChange> changed;

    private:
        struct Implementation;
        std::unique_ptr<Implementation> _implementation;
    };
}
