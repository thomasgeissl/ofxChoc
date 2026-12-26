#pragma once
#include "ofMain.h"
#include "../../dialogs.h"
#include "helpers.h"
#include <functional>

// of.dialogs, native dialogs as promises
namespace ofxChocDialogs {

struct Dialogs {
    std::function<void(int id, const ofJson& answer)> respond;

    void clear() { dialogs.clear(); }

    /// Texts are the message, title, name of filters, default text and default path.
    int show(const std::string& kind, const std::string& message, const std::string& title, const std::string& description,
             const std::string& defaultValue, const std::vector<std::string>& filters, const std::string& icon, const ofColor& color) {
        using Path = std::optional<std::filesystem::path>;
        const int id = ++last;
        const auto answer = [this, id](const ofJson& value) { if (respond) respond(id, value); };
        const auto path = [answer](const Path& path) { answer(path ? ofJson(text(*path)) : ofJson()); };
        ofxChoc::FileDialogOptions file { title, {}, filters, description };
        file.defaultPath = std::filesystem::path(std::u8string(defaultValue.begin(), defaultValue.end()));
        ofxChoc::MessageOptions options { title, icon == "warning" ? ofxChoc::MessageOptions::Warning
                                                : icon == "error" ? ofxChoc::MessageOptions::Error
                                                : icon == "question" ? ofxChoc::MessageOptions::Question : ofxChoc::MessageOptions::Info };
        if (kind == "openFile") dialogs.openFile(file, path);
        else if (kind == "saveFile") dialogs.saveFile(file, path);
        else if (kind == "openFolder") dialogs.openFolder(file, path);
        else if (kind == "openFiles") dialogs.openFiles(file, [answer](const std::vector<std::filesystem::path>& paths) {
            auto list = ofJson::array();
            for (const auto& path : paths) list.push_back(text(path));
            answer(list.empty() ? ofJson() : list);
        });
        else if (kind == "pickColor") dialogs.pickColor(color, [answer](const std::optional<ofColor>& color) {
            answer(color ? ofJson { color->r, color->g, color->b, color->a } : ofJson());
        }, title);
        else if (kind == "prompt") dialogs.prompt(message, defaultValue, [answer](const std::optional<std::string>& text) {
            answer(text ? ofJson(*text) : ofJson());
        }, title);
        else if (kind == "confirm") dialogs.confirm(message, [answer](bool yes) { answer(yes); }, options);
        else dialogs.message(message, [answer] { answer(ofJson()); }, options);
        return id;
    }

private:
    ofxChoc::Dialogs dialogs;
    int last = 0;

    static std::string text(const std::filesystem::path& path) {
        const auto utf8 = path.u8string();
        return { utf8.begin(), utf8.end() };
    }
};

inline void bind(choc::javascript::Context& ctx, Dialogs& dialogs) {
    ctx.registerFunction("_ofDialogs_show", [&dialogs](choc::javascript::ArgumentList v) -> choc::value::Value {
        std::vector<std::string> filters;
        for (uint32_t i = 0; i < v[5]->size(); ++i) filters.emplace_back((*v[5])[i].getString());
        const auto text = [&v](size_t i) { return fromJS<std::string>(v[i]); };
        const auto channel = [&v](size_t i) { return static_cast<unsigned char>(ofClamp(fromJS<float>(v[i]), 0, 255)); };
        return toJS(dialogs.show(text(0), text(1), text(2), text(3), text(4), filters, text(6), ofColor(channel(7), channel(8), channel(9), channel(10))));
    });
    ctx.run(R"dialogs((() => {
const pending = new Map();
const show = (kind, { message = "", title = "", description = "", defaultValue = "", filters = [], icon = "info", color = [255, 255, 255, 255] }) =>
    new Promise(resolve => {
        const fail = () => { throw new TypeError(`Invalid arguments for of.dialogs.${kind}`); };
        if (![title, description, defaultValue].every(text => typeof text === "string")) fail();
        if (typeof filters === "string") filters = [filters];
        if (!Array.isArray(filters) || !filters.every(filter => typeof filter === "string")) fail();
        if (!["info", "warning", "error", "question"].includes(icon) || !color.every(Number.isFinite)) fail();
        pending.set(_ofDialogs_show(kind, String(message), title, description, defaultValue, filters, icon, ...color), resolve);
    });
globalThis._ofDialogs_respond = (id, answer) => {
    const resolve = pending.get(id);
    pending.delete(id);
    resolve(answer);
};
const file = kind => ({ title, defaultPath, filters, description } = {}) => show(kind, { title, defaultValue: defaultPath, filters, description });
of.dialogs = Object.freeze({
    openFile: file("openFile"),
    openFiles: file("openFiles"),
    saveFile: file("saveFile"),
    openFolder: file("openFolder"),
    pickColor: async ({ r, g, b, a = 255 } = { r: 255, g: 255, b: 255 }, { title } = {}) => {
        const color = await show("pickColor", { color: [r, g, b, a], title });
        return color && new of.Color(...color);
    },
    prompt: (message, defaultValue, { title } = {}) => show("prompt", { message, defaultValue, title }),
    confirm: (message, { title, icon = "question" } = {}) => show("confirm", { message, title, icon }),
    message: async (message, { title, icon } = {}) => { await show("message", { message, title, icon }); },
});
})())dialogs");
}

} // namespace ofxChocDialogs
