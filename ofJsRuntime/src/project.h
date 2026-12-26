#pragma once
#include "typeDefinitions.h"
#include <filesystem>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>

// Creates sketch folders with everything that an editor needs for autocompletion.
namespace project {

namespace fs = std::filesystem;

inline constexpr std::string_view config = R"json({
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020"],
    "module": "ES2020",
    "moduleResolution": "bundler",
    "moduleDetection": "force",
    "checkJs": true,
    "strict": false,
    "types": []
  },
  "include": ["**/*.js", "of.d.ts"]
}
)json";

inline constexpr std::string_view sketch = R"js(let x = 320;
let y = 240;

function setup() {
    of.setWindowShape(640, 480);
}

function draw() {
    of.background(20);
    of.setColor(255, 120, 60);
    of.drawCircle(x, y, 30 + 10 * Math.sin(of.getElapsedTimef() * 3));
}

function mouseMoved(mouseX, mouseY) {
    x = mouseX;
    y = mouseY;
}
)js";

inline std::string types() {
    std::string text;
    for (auto part : typeDefinitions) text += part;
    return text;
}

inline void write(const fs::path& path, std::string_view text) {
    std::ofstream file(path, std::ios::binary);
    file.write(text.data(), std::streamsize(text.size()));
    file.close();
    if (!file) throw std::runtime_error("Could not write " + path.string());
}

inline void create(const fs::path& folder, const std::string& program) {
    for (auto name : { "of.d.ts", "jsconfig.json", "sketch.js" })
        if (fs::symlink_status(folder / name).type() != fs::file_type::not_found)
            throw std::runtime_error((folder / name).string() + " already exists, nothing was changed");
    fs::create_directories(folder);
    write(folder / "of.d.ts", types());
    write(folder / "jsconfig.json", config);
    write(folder / "sketch.js", sketch);
    std::cout << "Created " << folder.string() << "\nOpen the folder in your editor, and start the sketch with:\n\""
              << program << "\" -f \"" << (folder / "sketch.js").string() << "\" --watch" << std::endl;
}

inline void updateTypes(const fs::path& folder) {
    if (!fs::is_directory(folder)) throw std::runtime_error(folder.string() + " is not a folder");
    write(folder / "of.d.ts", types());
    std::cout << "Updated " << (folder / "of.d.ts").string() << std::endl;
}

// Handles --init and --types, both with an optional folder. Returns false if there is neither.
inline bool run(int argc, const char** argv, int& result) {
    for (int i = 1; i < argc; ++i) {
        const std::string argument = argv[i];
        const auto equals = argument.find('=');
        const auto option = argument.substr(0, equals);
        if (option != "--init" && option != "--types") continue;
        std::string folder = ".";
        if (equals != std::string::npos) folder = argument.substr(equals + 1);
        else if (i + 1 < argc && argv[i + 1][0] != '-') folder = argv[i + 1];
        result = 0;
        try {
            if (folder.empty()) throw std::runtime_error("Expected a folder after " + option + "=");
            const auto path = (fs::absolute(folder) / "").lexically_normal().parent_path();
            if (option == "--init") create(path, argv[0]);
            else updateTypes(path);
        } catch (const std::exception& e) {
            std::cerr << e.what() << std::endl;
            result = 1;
        }
        return true;
    }
    return false;
}

}
