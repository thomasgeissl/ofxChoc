#pragma once
#include "ofMain.h"
#include <functional>
#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace ofxChoc
{
    struct FileDialogOptions
    {
        std::string title;
        /// Where the dialog starts, optionally with a file name. Relative paths start in the data folder.
        std::filesystem::path defaultPath;
        /// File extensions, such as "png" or "*.png". Empty for all files.
        std::vector<std::string> filters;
        /// Name of the filters, such as "Images". Not visible on macOS.
        std::string description;
    };

    struct MessageOptions
    {
        enum Icon
        {
            Info,
            Warning,
            Error,
            Question
        };
        std::string title;
        Icon icon = Info;
    };

    /// Native dialogs that do not stop the application.
    ///
    /// Callbacks run on the main thread, before ofApp::update(). Only one dialog is open at a time,
    /// also with several objects: others wait until it is closed. Destroying the object drops its callbacks.
    class Dialogs
    {
    public:
        // Without a value if the user cancels.
        using PathCallback = std::function<void(const std::optional<std::filesystem::path> &)>;
        using ColorCallback = std::function<void(const std::optional<ofColor> &)>;
        using TextCallback = std::function<void(const std::optional<std::string> &)>;

        Dialogs();
        ~Dialogs();
        Dialogs(const Dialogs &) = delete;
        Dialogs &operator=(const Dialogs &) = delete;

        // The functions for files throw std::invalid_argument for filters that are not file extensions.
        void openFile(FileDialogOptions options, PathCallback callback);
        /// The list is empty if the user cancels.
        void openFiles(FileDialogOptions options, std::function<void(const std::vector<std::filesystem::path> &)> callback);
        /// Only asks for the path. The dialog warns if the file exists.
        void saveFile(FileDialogOptions options, PathCallback callback);
        /// Uses only the title and the default path.
        void openFolder(FileDialogOptions options, PathCallback callback);
        void pickColor(const ofColor &color, ColorCallback callback, const std::string &title = "");

        void message(const std::string &text, std::function<void()> callback = nullptr, MessageOptions options = {});
        /// Asks a question with the answers yes and no.
        void confirm(const std::string &text, std::function<void(bool)> callback, MessageOptions options = {"", MessageOptions::Question});
        /// Asks for a line of text.
        void prompt(const std::string &text, const std::string &defaultText, TextCallback callback, const std::string &title = "");

        /// Drops all callbacks and waiting dialogs. A dialog that is already open stays, but its result is ignored.
        void clear();

    private:
        struct Implementation;
        std::unique_ptr<Implementation> _implementation;
    };
}
