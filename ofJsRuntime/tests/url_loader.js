// Run with python3 ofJsRuntime/tests/url_loader.py /path/to/ofJsRuntime, which sets SERVER.
// Works in a new folder in the data folder and removes it at the end. Logs expected errors.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const throws = (f, text = "Invalid") => { try { f(); } catch (e) { return e.message.includes(text); } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ROOT = `ofxChoc-url-test-${Date.now()}`;
const at = name => `${ROOT}/${name}`;
const BYTES = Array.from({ length: 256 }, (_, i) => i);
const echo = options => of.loadURL({ url: `${SERVER}/echo`, ...options }).json();

function blocking() {
    const text = of.loadURL(`${SERVER}/text`);
    check(text.ok && text.status === 200 && text.error === "" && text.text() === "Grüße 👋\0end" && text.request.url === `${SERVER}/text`, "text");
    check(same([...of.loadURL(`${SERVER}/bytes`).data], BYTES) && same(of.loadURL(`${SERVER}/json`).json(), { list: [1, 2] }), "bytes and JSON");
    check(same(of.loadURL(`${SERVER}/redirect`).json(), { list: [1, 2] }) && of.loadURL(`${SERVER}/empty`).ok && of.loadURL(`${SERVER}/empty`).data.length === 0, "redirect and empty");
    check(of.loadURL(`${SERVER}/large`).data.length === 1 << 22, "large");
    const missing = of.loadURL(`${SERVER}/missing`);
    check(!missing.ok && missing.status === 404 && missing.error === "HTTP status 404" && missing.text() === "not here", "404");
    for (const url of ["http://127.0.0.1:1/", "ftp://127.0.0.1/", "file:///etc/hosts", "http://a b/", `${SERVER}/drop`]) {
        const response = of.loadURL(url);
        check(!response.ok && response.status === -1 && response.error !== "", url);
    }
    const start = of.getElapsedTimef();
    check(of.loadURL({ url: `${SERVER}/hang`, timeoutSeconds: 1 }).status === -1 && of.getElapsedTimef() - start < 3, "timeout");
}

function requests() {
    let e = echo({ headers: { "X-Test": "a", "X-Number": 3 }, method: undefined });
    check(e.method === "GET" && e.headers["x-test"] === "a" && e.headers["x-number"] === "3" && e.size === 0, "headers");
    e = echo({ method: "POST", body: JSON.stringify({ a: "ü" }), contentType: "application/json" });
    check(e.method === "POST" && e.text === '{"a":"ü"}' && e.headers["content-type"] === "application/json", "POST");
    e = echo({ method: "POST", body: new Uint8Array(BYTES).subarray(1) });
    check(e.method === "POST" && e.size === 255 && e.sum === 32640, "POST bytes");
    check(echo({ method: "POST" }).method === "POST" && echo({ method: "POST", body: "" }).size === 0, "empty POST");
    const large = new Uint8Array(3 << 20).fill(1);
    check(echo({ method: "POST", body: large.subarray(0, 1 << 20) }).sum === 1 << 20, "1 MB POST");
    // openFrameworks would send freed memory.
    check(throws(() => echo({ method: "POST", body: large }), "limited to 1 MB") && throws(() => echo({ method: "PUT", body: "a" })), "large body and PUT");
    const head = of.loadURL({ url: `${SERVER}/large`, headerOnly: true });
    check(head.ok && head.data.length === 0, "header only");
}

function invalid() {
    const url = `${SERVER}/text`;
    for (const f of [() => of.loadURL(), () => of.loadURL(""), () => of.loadURL(3), () => of.loadURL({}), () => of.loadURL(url, "x"), () => of.loadURL("http://a\0b"), () => of.loadURL("http://a\r\nb"),
        () => of.loadURL({ url, methd: "GET" }), () => of.loadURL({ url, method: "DELETE" }), () => of.loadURL({ url, timeoutSeconds: -1 }), () => of.loadURL({ url, headers: { "a b": 1 } }),
        () => of.loadURL({ url, headers: { a: "1\r\nInjected: 2" } }), () => of.loadURL({ url, contentType: "a\nb" }), () => of.loadURL({ url, method: "POST", body: 3 }), () => of.loadURL({ url, toString: 1 }),
        () => of.loadURLAsync(url, 3), () => of.loadURLAsync(url, "name", 3), () => of.saveURLTo(url), () => of.saveURLTo(url, ""), () => of.saveURLAsync(url, "a", 3), () => of.removeURLRequest("a")])
        check(throws(f), `${f}`);
    check(throws(() => of.loadURL({ url, body: "a" }), "cannot have a body") && throws(() => of.loadURL({ url, method: "POST", body: "a", headerOnly: true }), "cannot have"), "methods");
    check(throws(() => of.saveURLTo({ url, headerOnly: true }, at("x")), "nothing to save") && throws(() => of.saveURLTo(url, ROOT), "is a folder") && throws(() => of.saveURLAsync(url, `${ROOT}/`), "is a folder"), "save arguments");
}

function saving() {
    const save = (path, name) => of.saveURLTo(`${SERVER}${path}`, at(name));
    let response = save("/bytes", "new/folder/bytes");
    check(response.ok && response.data.length === 0 && same([...of.bufferFromFile(at("new/folder/bytes"))], BYTES), "save");
    check(save("/json", "file").ok && !save("/missing", "file").ok && !save("/drop", "file").ok && of.stringFromFile(at("file")) === '{"list": [1, 2]}', "a failure keeps the file");
    check(save("/text", "file").ok && of.stringFromFile(at("file")) === "Grüße 👋\0end", "replace");
    response = save("/text", "file/inside");
    check(!response.ok && response.status === 200 && response.error === "Cannot write file" && of.stringFromFile(at("file")).startsWith("Grüße"), "cannot write");
    check(new of.Directory(ROOT).listDir() === 2, "no other files");
}

// Requests in the background
const seen = [], notified = [], progress = [];
let started, failures = 0, step = 0, stopped;
function urlResponse(response) { notified.push(response.id); }

function background() {
    started = of.getElapsedTimef();
    const ids = [1, 2, 3, 4].map(i => of.loadURLAsync(`${SERVER}/slow${i}`, response => seen.push(response.text())));
    check(new Set(ids.map(request => request.id)).size === 4 && of.getElapsedTimef() - started < 0.3, "does not wait");
    of.removeURLRequest(of.loadURLAsync(`${SERVER}/slow-removed`, () => seen.push("removed")));
    of.removeURLRequest(12345678);
    of.removeURLRequest(of.loadURLAsync(`${SERVER}/slow-removed`, () => seen.push("removed")).id);
    of.removeURLRequest(of.saveURLAsync(`${SERVER}/slow-file`, at("removed"), () => seen.push("removed")));
    of.saveURLAsync({ url: `${SERVER}/large`, progress: p => progress.push(p) }, at("large"), response => {
        check(response.ok && response.request.url.endsWith("/large") && new of.File(at("large")).getSize() === 1 << 22, "saved in the background");
        seen.push("large");
    });
    // Natively repeated forever
    of.loadURLAsync("http://127.0.0.1:1/", "offline", response => {
        check(response.status === -1 && response.request.name === "offline", "offline");
        ++failures;
        // Natively a deadlock
        check(of.loadURL(`${SERVER}/json`).ok, "blocking request in a callback");
        of.loadURLAsync(`${SERVER}/json`, "nested", nested => seen.push(nested.request.name));
    });
    of.loadURLAsync(`${SERVER}/json`, () => { throw Error("expected error in a callback"); });
    of.loadURLAsync(`${SERVER}/drop`);
    waiting();
}

async function waiting() {
    const response = await of.loadURLAsync(`${SERVER}/json`);
    check(response.ok && response.json().list[1] === 2, "await");
    const all = await Promise.all(["/text", "/missing"].map(path => of.loadURLAsync(SERVER + path)));
    check(all[0].ok && all[1].status === 404, "await several");
    check((await of.saveURLAsync(`${SERVER}/json`, at("awaited"))).ok && of.File.doesFileExist(at("awaited")), "await a file");
    seen.push("awaited");
    const removed = of.loadURLAsync(`${SERVER}/slow-awaited`);
    of.removeURLRequest(removed);
    await removed;
    seen.push("removed");
}

const expected = ["/slow1", "/slow2", "/slow3", "/slow4", "awaited", "large", "nested"];
function update() {
    const time = of.getElapsedTimef() - started;
    if (step === 0 && (seen.length >= expected.length && notified.length >= 13 || time > 10)) {
        check(same([...seen].sort(), expected), `responses ${seen}`);
        check(time < 2.5, `requests run at the same time, ${time} s`);
        stopped = of.getElapsedTimef();
        step = 1;
    } else if (step === 1 && of.getElapsedTimef() - stopped > 1.5) {
        check(failures === 1 && notified.length === 13 && seen.length === expected.length && !of.File.doesFileExist(at("removed")), "one response for each request");
        check(progress.length > 0 && progress[progress.length - 1] === 1 && progress.every((p, i) => p >= 0 && (!i || p > progress[i - 1])), `progress ${progress}`);
        const counts = of.loadURL(`${SERVER}/counts`).json();
        check(counts["/drop"] === 3, "failed requests are not repeated");
        for (let i = 0; i < 20; ++i) of.loadURLAsync(`${SERVER}/slow-cleared`, () => seen.push("cleared"));
        of.removeAllURLRequests();
        of.loadURLAsync(`${SERVER}/json`, () => {
            check(!seen.includes("cleared") && of.loadURL(`${SERVER}/counts`).json()["/slow-cleared"] <= 6, "remove all");
            for (let i = 0; i < 3; ++i) of.loadURLAsync({ url: `${SERVER}/hang`, timeoutSeconds: 0 });
            step = 3;
            stopped = of.getElapsedTimef();
        });
        step = 2;
    } else if (step === 3 && of.getElapsedTimef() - stopped > 0.3) {
        step = 4;
        new of.Directory(ROOT).remove(true);
        console.log("URL LOADER PASS");
        of.exit();
    }
}

function setup() {
    check(new of.Directory(ROOT).create(), "folder");
    for (const test of [blocking, requests, invalid, saving, background]) test();
}
