// Run with ofJsRuntime -f ofJsRuntime/tests/files.js
// Works in a new folder in the data folder and removes it at the end.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = (f, text = "Invalid arguments") => { try { f(); } catch (e) { return e.message.includes(text); } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const { File, Directory, FilePath } = of;
const ROOT = `ofxChoc-files-test-${Date.now()}`;
const at = name => `${ROOT}/${name}`;
const read = name => of.stringFromFile(at(name));
const write = (name, text = name) => check(of.bufferToFile(at(name), text), `write ${name}`);

function contents() {
    const text = "Grüße 👋\r\nzwei\n\nlast\0line";
    check(of.bufferToFile(at("new/folder/text.txt"), text) && read("new/folder/text.txt") === text, "text");
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    check(of.bufferToFile(at("bytes"), bytes) && same([...of.bufferFromFile(at("bytes"))], [...bytes]), "bytes");
    check(of.bufferToFile(at("part"), bytes.subarray(65, 68)) && read("part") === "ABC", "typed array view");
    check(of.bufferToFile(at("part"), bytes.buffer.slice(97, 99)) && read("part") === "ab", "array buffer replaces the file");
    check(of.bufferToFile(at("empty"), "") && read("empty") === "" && of.bufferFromFile(at("empty")).length === 0, "empty file");
    check(of.bufferToFile(at("odd"), "a\uD800b") && read("odd") === "a\uFFFDb", "lone surrogate");
    check(of.bufferToFile(at("odd"), new Uint8Array([65, 255, 66])) && read("odd") === "A\uFFFDB", "invalid UTF-8");
    check(of.bufferFromFile(at("missing")) === null && read("missing") === null && !File.doesFileExist(at("missing")), "missing file");
    check(of.bufferFromFile(ROOT) === null, "folder has no bytes");
    check(throws(() => of.bufferToFile(at("part"), 3)) && throws(() => of.bufferToFile(at("part"), new Float32Array(2))) && read("part") === "ab", "invalid data keeps the file");
    check(throws(() => of.stringFromFile("a\0b")) && throws(() => of.stringFromFile()) && throws(() => new File(3)), "invalid paths");
    const large = "0123456789abcdef".repeat(1 << 18);
    check(of.bufferToFile(at("large"), large) && read("large") === large && new File(at("large")).getSize() === large.length, "large file");
}

function streams() {
    write("lines", "one\r\ntwo\n\nfour");
    const file = new File(at("lines"));
    check(file.readLine() === "one" && file.readString() === "two\n\nfour" && file.readLine() === null && file.readString() === "", "read in steps");
    check(!file.writeFromBuffer("x") && file.changeMode(File.Append) && file.writeFromBuffer("\nfive") && file.writeFromBuffer(new Uint8Array([33])), "append");
    check(file.readString() === null && read("lines") === "one\r\ntwo\n\nfour\nfive!", "appended");
    check(file.changeMode(File.Append) && file.changeMode(File.ReadWrite) && file.readLine() === "one" && file.writeFromBuffer("TWO") && file.readString() === "\n\nfour\nfive!", "read and write");
    check(read("lines").startsWith("one\r\nTWO\n"), "written in place");
    file.close();
    check(file.path() === "" && !file.exists() && !file.changeMode(File.ReadOnly) && file.readLine() === null, "closed");
    check(!file.remove() && !file.create() && !file.moveTo(at("x")) && !file.copyTo(at("x")), "closed file has no place");
    check(!new File().open(at("missing")) && !new File().open(at("missing"), File.ReadWrite) && file.open(at("lines")) && file.readLine() === "one", "open after failure");
    check(throws(() => file.open(at("lines"), 5)) && throws(() => file.open(at("lines"), 0, 1)), "invalid mode");

    const log = new File(at("log"), File.WriteOnly);
    check(log.writeFromBuffer("first") && log.changeMode(File.WriteOnly) && log.create(at("other")) && log.writeFromBuffer(" second"), "keep writing");
    check(read("log") === "first second" && read("other") === "", "creating another file keeps this one");
    check(log.create() && read("log") === "", "create empties");
    log.destroy();
    check(throws(() => log.exists(), "destroyed"), "destroyed");
}

function info() {
    write("Some.Name.TXT", "12345");
    const file = new File(at("Some.Name.TXT"), File.Reference);
    check(file.getExtension() === "TXT" && file.getFileName() === "Some.Name.TXT" && file.getBaseName() === "Some.Name" && file.getSize() === 5, "names");
    check(file.exists() && file.isFile() && !file.isDirectory() && !file.isLink() && !file.isDevice() && !file.isHidden(), "kind");
    check(file.getAbsolutePath() === of.toDataPath(at("Some.Name.TXT"), true) && file.getEnclosingDirectory().endsWith(`${ROOT}/`), "places");
    check(file.canRead() && file.canWrite() && !file.setWriteable(false).canWrite() && file.setWriteable().canWrite(), "permissions");
    const missing = new File(at("missing"));
    check(!missing.canRead() && !missing.canWrite() && !missing.canExecute() && missing.getSize() === 0 && !missing.isFile() && !missing.isDevice(), "missing file");
}

function transfers() {
    write("a", "A");
    write("b", "B");
    check(!File.copyFromTo(at("a"), at("b")) && !File.moveFromTo(at("a"), at("b")) && read("b") === "B" && read("a") === "A", "keep existing file");
    check(!File.copyFromTo(at("a"), at("a"), true, true) && !File.moveFromTo(at("a"), at("a"), true, true) && read("a") === "A", "onto itself");
    check(File.copyFromTo(at("a"), at("b"), true, true) && read("b") === "A" && read("a") === "A", "overwrite");
    check(File.copyFromTo(at("a"), at("deep/er/c")) && read("deep/er/c") === "A", "creates folders");
    check(File.copyFromTo(at("a"), at("deep")) && read("deep/a") === "A" && File.copyFromTo(at("a"), at("slash/")) && read("slash/a") === "A", "into a folder");
    check(!File.copyFromTo("", at("x")) && !File.copyFromTo(at("missing"), at("x")) && !File.copyFromTo(at("a"), ""), "nothing to copy");

    const file = new File(at("b"), File.WriteOnly);
    file.writeFromBuffer("moved");
    check(file.moveTo(at("c")) && file.getFileName() === "c" && read("c") === "moved" && read("b") === null, "moving keeps the contents");
    check(!file.moveTo(at("a")) && file.getFileName() === "c" && file.renameTo(at("C")) && file.getFileName() === "C" && read("C") === "moved", "change case");
    check(file.remove() && !file.exists() && !file.remove() && File.removeFile(at("slash/a")) && !File.removeFile(at("slash/a")), "remove");

    check(!new File(at("deep")).copyTo(at("deep/er/x")) && !Directory.removeDirectory(at("deep"), false) && read("deep/er/c") === "A", "keep folder");
    const deep = new Directory(at("deep"));
    check(!deep.copyTo(at("deep/er/x"), true, true) && !new Directory(at("deep/er")).moveTo(at("deep"), true, true) && read("deep/er/c") === "A", "nested folders");
    check(deep.copyTo(at("copy")) && read("copy/er/c") === "A" && !deep.copyTo(at("copy")), "copy folder");
    write("copy/extra");
    check(deep.copyTo(at("copy"), true, true) && read("copy/extra") === null && read("copy/a") === "A", "overwriting replaces the folder");
    check(!deep.copyTo(at("a"), true, true) && read("a") === "A", "folder over file");
    check(deep.renameTo(at("moved")) && !Directory.doesDirectoryExist(at("deep")) && deep.exists() && deep.listDir() === 2 && read("moved/er/c") === "A", "move folder");
    check(!deep.remove(false) && deep.remove(true) && !deep.exists() && !deep.remove(true), "remove folder");
}

function folders() {
    check(!Directory.createDirectory(at("x/y")) && Directory.createDirectory(at("x/y"), true, true) && Directory.createDirectory(at("x/y/")), "create");
    check(new Directory(at("x/z")).create() && FilePath.createEnclosingDirectory(at("q/r/file")) && Directory.doesDirectoryExist(at("q/r")), "create more");
    check(Directory.isDirectoryEmpty(at("q/r")) && !Directory.isDirectoryEmpty(at("q")) && !Directory.isDirectoryEmpty(at("missing")) && !Directory.doesDirectoryExist(at("a")), "empty");

    for (const name of ["frame10.PNG", "frame2.png", "frame1.png", "10.txt", "9.txt", "a.txt", ".hidden"]) write(`list/${name}`);
    const dir = new Directory(at("list"));
    const names = d => Array.from({ length: d.size() }, (_, i) => d.getName(i));
    check(dir.size() === 0 && dir.listDir() === 6 && dir.sort() === dir && same(names(dir), ["9.txt", "10.txt", "a.txt", "frame1.png", "frame2.png", "frame10.PNG"]), "natural order");
    check(same(names(dir.sort(Directory.SORT_FAST)), ["10.txt", "9.txt", "a.txt", "frame1.png", "frame10.PNG", "frame2.png"]), "fast order");
    check(dir.sort(Directory.SORT_BY_DATE).size() === 6 && dir.getPath(0) === `${ROOT}/list/${dir.getName(0)}` && dir.getOriginalDirectory() === `${ROOT}/list/`, "paths");
    check(dir.setShowHidden(true).listDir() === 7 && dir.getShowHidden(), "hidden files");
    check(dir.allowExt("png").listDir() === 3 && dir.allowExt(".txt").listDir() === 6, "extensions");
    const sorted = dir.getSorted();
    check(sorted.getName(0) === "9.txt" && sorted.getFile(0, File.ReadOnly).readString() === "list/9.txt" && sorted.getFile(0).readString() === null, "file of a folder");
    check([...sorted].map(f => f.getFileName()).join() === names(sorted).join() && new Directory(at("list")).getFiles().length === 6, "iterate");
    check(throws(() => dir.getName(6)) && throws(() => dir.getFile(-1)) && throws(() => dir.getPath(0.5)) && throws(() => dir.sort(3)), "invalid index");
    const copy = dir.clone();
    dir.reset();
    check(dir.path() === "" && !dir.exists() && !dir.create() && !dir.remove(true) && dir.listDir() === 0 && dir.getFiles().length === 0 && copy.size() === 6, "reset");
    check(copy.listDir(at("missing")) === 0 && copy.size() === 0 && new Directory(at("empty-folder")).create() && copy.listDir(at("empty-folder")) === 0, "nothing to list");
    check(new Directory(at(".hidden-folder")).isHidden() && !copy.isHidden() && copy.canRead() && copy.canWrite(), "folder info");
    const absolute = new Directory(of.toDataPath(at("list"), true));
    check(absolute.listDir() === 6 && absolute.getFiles().every(f => f.isFile() && f.getAbsolutePath() === f.path()), "absolute folder");
}

function protection() {
    const data = of.toDataPath("", true);
    write("safe");
    for (const path of ["", ".", data, "..", `${ROOT}/..`, "/"])
        check(!Directory.removeDirectory(path, true) && !new Directory(path).remove(true) && !new File(path, File.Reference).remove(true) && !File.removeFile(path), `remove ${path}`);
    check(!new Directory("").moveTo(`/tmp/${ROOT}`, false) && !new Directory(at("list")).copyTo("", true, true) && !new Directory(at("list")).moveTo(data, false, true), "move the data folder");
    check(read("safe") === "safe" && Directory.doesDirectoryExist(""), "data folder survives");
}

function paths() {
    check(FilePath.getFileExt("a/b.tar.gz") === "gz" && FilePath.removeExt("a/b.txt") === "a/b" && FilePath.getFileName("a/b.txt") === "b.txt" && FilePath.getBaseName("a/b.txt") === "b", "names");
    check(FilePath.addTrailingSlash("a") === "a/" && FilePath.removeTrailingSlash("a/") === "a" && FilePath.addLeadingSlash("a") === "/a" && FilePath.getPathForDirectory("a") === "a/", "slashes");
    check(FilePath.join("a", "b") === "a/b" && FilePath.isAbsolute("/a") && !FilePath.isAbsolute("a") && FilePath.makeRelative("/a/b", "/a/c") === "../c", "relations");
    check(FilePath.getEnclosingDirectory("/a/b") === "/a/" && FilePath.getEnclosingDirectory("a/b", false) === "a/" && FilePath.getAbsolutePath("x") === of.toDataPath("x", true), "folders");
    check(FilePath.getCurrentExePath().startsWith(FilePath.getCurrentExeDir()) && FilePath.getAppName().length > 0 && Directory.doesDirectoryExist(FilePath.getUserHomeDir()), "system");
    check(of.getExtensionLower("A.PNG") === ".png" && throws(() => FilePath.join("a"), "of.FilePath.join") && throws(() => FilePath.getFileName("a\0")), "invalid");

    const root = of.toDataPath("", true), folder = of.toDataPath(at("list"), true);
    of.setDataPathRoot(folder);
    const moved = File.doesFileExist("a.txt") && of.stringFromFile("a.txt") === "list/a.txt";
    of.setDataPathRoot(root);
    check(moved && File.doesFileExist(at("list/a.txt")), "data path root");
    of.disableDataPath();
    const plain = of.toDataPath("a") === "a";
    of.enableDataPath();
    check(plain && of.toDataPath("a") !== "a" && of.restoreWorkingDirectoryToDefault(), "data path");
}

function setup() {
    try {
        contents();
        streams();
        info();
        transfers();
        folders();
        protection();
        paths();
        for (let i = 0; i < 2000; ++i) new File(at("safe")).readLine();
        console.log("FILES PASS");
        of.exit();
    } finally {
        of.enableDataPath();
        Directory.removeDirectory(ROOT, true);
    }
}
