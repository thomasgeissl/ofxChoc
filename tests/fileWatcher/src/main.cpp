// Run with make && make RunRelease and look for FILE WATCHER PASS. It needs no display.
#include "ofMain.h"
#include "ofAppNoWindow.h"
#include "ofxChoc.h"

namespace fs = std::filesystem;
using ofxChoc::FileChange;
using ofxChoc::FileWatcher;

const auto mainThread = std::this_thread::get_id();
fs::path folder;

void write(const fs::path &path, const std::string &text) { std::ofstream(path) << text; }

void check(bool value, const std::string &label, const std::string &details = "")
{
    if (value) return;
    std::cout << "Failed: " << label << "\n" << details << std::endl;
    std::_Exit(1);
}

struct Log
{
    std::vector<std::string> changes;
    void add(const FileChange &change)
    {
        check(std::this_thread::get_id() == mainThread, "main thread");
        const char *types[] = {"created ", "modified ", "removed "};
        changes.push_back(types[change.type] + change.path.lexically_relative(folder).generic_string());
    }
    void changed(FileChange &change) { add(change); }
};

void run(int milliseconds)
{
    const auto end = std::chrono::steady_clock::now() + std::chrono::milliseconds(milliseconds);
    while (std::chrono::steady_clock::now() < end)
    {
        ofEvents().notifyUpdate();
        std::this_thread::sleep_for(std::chrono::milliseconds(5));
    }
}

void expect(Log &log, std::vector<std::string> expected, const std::string &label)
{
    run(1700); // longer than all intervals, so that repeated changes would show up
    std::string details;
    for (const auto &change : log.changes) details += "  " + change + "\n";
    std::sort(log.changes.begin(), log.changes.end());
    std::sort(expected.begin(), expected.end());
    check(log.changes == expected, label, details);
    log.changes.clear();
}

void testFile()
{
    const auto file = folder / "a.txt";
    write(file, "1");
    FileWatcher watcher;
    Log log, events;
    ofAddListener(watcher.changed, &events, &Log::changed);
    check(watcher.watch(file, [&](const FileChange &change) { log.add(change); }), "watch");
    expect(log, {}, "nothing changed");
    write(file, "22");
    expect(log, {"modified a.txt"}, "save");
    check(events.changes == std::vector<std::string>{"modified a.txt"}, "event");
    write(file, "33");
    expect(log, {"modified a.txt"}, "save with the same size");
    for (int i = 0; i < 20; i++)
    {
        std::ofstream(file, std::ios::app) << "more";
        run(10);
    }
    expect(log, {"modified a.txt"}, "slow save");
    for (int i = 0; i < 2; i++)
    {
        write(folder / "temporary", "replaced" + std::to_string(i));
        fs::rename(folder / "temporary", file);
        expect(log, {"modified a.txt"}, "replaced by an editor");
    }
    fs::remove(file);
    write(file, "back at once");
    expect(log, {"modified a.txt"}, "removed and written again");
    fs::permissions(file, fs::perms::owner_exec, fs::perm_options::add);
    write(folder / "other.txt", "1");
    expect(log, {}, "permissions and other files");
    fs::remove(file);
    expect(log, {"removed a.txt"}, "remove");
    write(file, "1");
    expect(log, {"created a.txt"}, "create");

    Log second;
    watcher.watch(file, [&](const FileChange &change) { second.add(change); });
    write(file, "2222");
    expect(second, {"modified a.txt"}, "replaced callback");
    check(log.changes.empty(), "old callback");
    watcher.unwatch(file);
    write(file, "33333");
    expect(second, {}, "unwatch");
    ofRemoveListener(watcher.changed, &events, &Log::changed);
}

void testFolder()
{
    const auto root = folder / "root";
    fs::create_directories(root / "sub");
    write(root / "sub/a", "1");
    FileWatcher watcher;
    Log log;
    watcher.watch(root.string() + "/", [&](const FileChange &change) { log.add(change); });
    write(root / "sub/a", "22");
    write(root / "b", "1");
    expect(log, {"modified root/sub/a", "created root/b"}, "two files");
    fs::rename(root / "b", root / "c");
    expect(log, {"removed root/b", "created root/c"}, "rename");
    fs::create_directories(root / "new/deep");
    run(300);
    write(root / "new/deep/d", "1");
    expect(log, {"created root/new/deep/d"}, "new folder");
    write(folder / "outside", "1");
    fs::rename(folder / "outside", root / "inside");
    expect(log, {"created root/inside"}, "moved from another folder");
    fs::remove_all(root / "new");
    expect(log, {"removed root/new/deep/d"}, "remove folder");
    watcher.clear();
    write(root / "c", "333");
    expect(log, {}, "clear");
}

void testPaths()
{
    FileWatcher watcher;
    Log log;
    const auto add = [&](const FileChange &change) { log.add(change); };
    check(!watcher.watch(folder / "no/such/file") && !watcher.watch(""), "missing folder");
    write(folder / "ü.txt", "1");
    check(watcher.watch(folder / "ü.txt", add) && watcher.watch("relative.txt", add), "paths");
    write(folder / "ü.txt", "22");
    write(folder / "relative.txt", "1");
    expect(log, {"modified ü.txt", "created relative.txt"}, "umlaut and data folder");
}

void testLifetime()
{
    const auto file = folder / "busy";
    write(file, "0");
    {
        // Callbacks may change the watcher.
        FileWatcher watcher;
        int calls = 0;
        watcher.watch(file, [&](const FileChange &) {
            calls++;
            watcher.clear();
            watcher.watch(folder / "next", [&](const FileChange &) { calls += 10; });
        });
        write(file, "11");
        run(1500);
        write(folder / "next", "1");
        write(file, "222");
        run(1500);
        check(calls == 11, "callback changes the watcher", std::to_string(calls));
    }
    std::atomic<bool> stop{false};
    std::thread writer([&] { while (!stop) write(file, "x"); });
    for (int i = 0; i < 300; i++)
    {
        FileWatcher watcher;
        watcher.watch(folder, [](const FileChange &) {});
        run(1 + i % 12);
    }
    stop = true;
    writer.join();
}

int main()
{
    ofSetupOpenGL(std::make_shared<ofAppNoWindow>(), 100, 100, OF_WINDOW);
    folder = fs::canonical(fs::temp_directory_path()) / ("ofxChoc-watcher-" + std::to_string(std::chrono::system_clock::now().time_since_epoch().count()));
    fs::create_directories(folder);
    ofSetDataPathRoot(folder);
    testFile();
    testFolder();
    testPaths();
    testLifetime();
    fs::remove_all(folder);
    std::cout << "FILE WATCHER PASS" << std::endl;
}
