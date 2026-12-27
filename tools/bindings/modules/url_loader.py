"""HTTP functions of ofURLFileLoader.h, written by hand for request options and callbacks."""
from emitters import cpp

NAME = "URLLoader"
HEADER = "utils/ofURLFileLoader.h"
INCLUDES = ("urlAccess.h",)
PRELUDE = r"""const isText = v => typeof v === "string" && !v.includes("\0");
const isLine = v => isText(v) && !/[\r\n]/.test(v);
const isCount = v => Number.isInteger(v) && v >= 0 && v <= 2147483;
const encode = d => typeof d === "string" ? new Uint8Array(_ofxChoc_encode(d.replace(/[\uD800-\uDFFF]/gu, "\uFFFD"))) :
    d instanceof ArrayBuffer ? new Uint8Array(d) :
    ArrayBuffer.isView(d) && d.BYTES_PER_ELEMENT === 1 ? d : null;
class HttpResponse {
    #buffer; #owner;
    constructor(request, result) {
        this.request = request;
        this.id = result.id;
        this.status = result.status;
        this.error = result.error;
        this.#buffer = result.buffer;
        this.#owner = _ofxChoc_own("buffer", result.buffer);
    }
    get ok() { return this.error === ""; }
    get data() { return new Uint8Array(_ofxChoc_read("buffer", this.#buffer)); }
    text() { return _ofxChoc_decode("buffer", this.#buffer); }
    json() { return JSON.parse(this.text()); }
}
const OPTIONS = {
    url: v => isLine(v) && v !== "", name: isText, method: v => ["GET", "POST"].includes(v), contentType: isLine,
    headers: v => v && typeof v === "object" && Object.entries(v).every(([k, x]) => /^[-\w!#$%&'*+.^`|~]+$/.test(k) && isLine(String(x))),
    body: v => encode(v) !== null, timeoutSeconds: isCount, headerOnly: v => typeof v === "boolean", progress: v => typeof v === "function",
};
const parse = (name, input, seconds) => {
    const given = typeof input === "string" ? { url: input } : input;
    if (!given || typeof given !== "object" || !("url" in given)) throw new TypeError(`Invalid arguments for of.${name}`);
    const request = { method: "GET", headers: {}, contentType: "", timeoutSeconds: seconds, headerOnly: false };
    for (const [key, value] of Object.entries(given)) {
        if (value === undefined) continue;
        if (!Object.prototype.hasOwnProperty.call(OPTIONS, key) || !OPTIONS[key](value)) throw new TypeError(`Invalid ${key} for of.${name}`);
        request[key] = value;
    }
    request.name ??= request.url;
    const size = request.body === undefined ? 0 : encode(request.body).length;
    if (request.method === "GET" ? size > 0 : request.headerOnly) throw new TypeError(`A ${request.method} request cannot have ${size ? "a body" : "headerOnly"}`);
    if (request.headerOnly && name.startsWith("save")) throw new TypeError("A headerOnly request has nothing to save");
    // openFrameworks frees these, and the body of PUT requests, before it sends them.
    if (size > 1048576) throw new RangeError("The body of a request is limited to 1 MB");
    return request;
};
const send = (request, path, call) => {
    let buffer = -1;
    if (request.body !== undefined) {
        const bytes = encode(request.body);
        buffer = _ofURL_newBuffer(bytes.length);
        _ofxChoc_write("buffer", buffer, bytes.buffer, bytes.byteOffset, bytes.length);
    }
    try {
        return call(request.url, request.method, buffer, request.contentType, request.timeoutSeconds, request.headerOnly, path,
            Object.entries(request.headers).flatMap(([k, v]) => [k, String(v)]), request.progress !== undefined);
    } finally { if (buffer >= 0) _ofURL_releaseBuffer(buffer); }
};
const pending = new Map();
const start = (request, path, callback) => {
    const id = send(request, path, _ofURL_start);
    // Stays open if the request is removed.
    const promise = new Promise(resolve => pending.set(id, { request, callback, resolve }));
    return Object.defineProperty(promise, "id", { value: id });
};
globalThis._ofURL_progress = (id, value) => pending.get(id)?.request.progress(value);
globalThis._ofURL_respond = id => {
    const { request, callback, resolve } = pending.get(id);
    pending.delete(id);
    const response = new HttpResponse(request, _ofURL_take(id));
    try { callback?.(response); }
    finally {
        resolve(response);
        if (typeof urlResponse === "function") urlResponse(response);
    }
};
const isPath = p => isText(p) && p !== "";
const optional = (f, kind) => f === undefined || typeof f === kind;
const LOAD_SECONDS = 30, SAVE_SECONDS = 600;""".split("\n")
ALIASES = """of.loadURL = (...a) => {
    if (a.length !== 1) throw new TypeError("Invalid arguments for of.loadURL");
    const request = parse("loadURL", a[0], LOAD_SECONDS);
    return new HttpResponse(request, send(request, "", _ofURL_load));
};
of.loadURLAsync = (input, ...a) => {
    // The name may be left out.
    const [name, callback] = typeof a[0] === "function" ? [undefined, ...a] : a;
    if (a.length > 2 || !(name === undefined || isText(name)) || !optional(callback, "function")) throw new TypeError("Invalid arguments for of.loadURLAsync");
    const request = parse("loadURLAsync", input, LOAD_SECONDS);
    if (name) request.name = name;
    return start(request, "", callback);
};
of.saveURLTo = (...a) => {
    if (a.length !== 2 || !isPath(a[1])) throw new TypeError("Invalid arguments for of.saveURLTo");
    const request = parse("saveURLTo", a[0], SAVE_SECONDS);
    return new HttpResponse(request, send(request, a[1], _ofURL_load));
};
of.saveURLAsync = (input, path, callback) => {
    if (!isPath(path) || !optional(callback, "function")) throw new TypeError("Invalid arguments for of.saveURLAsync");
    return start(parse("saveURLAsync", input, SAVE_SECONDS), path, callback);
};
of.removeURLRequest = (...a) => {
    const id = a[0] instanceof Promise ? a[0].id : a[0];
    if (a.length !== 1 || !Number.isInteger(id)) throw new TypeError("Invalid arguments for of.removeURLRequest");
    pending.delete(id);
    _ofURL_remove(id);
};
of.removeAllURLRequests = () => {
    pending.clear();
    _ofURL_clear();
};""".split("\n")
REQUEST = "string | OfHttpRequest"
CALLBACK = "(response: OfHttpResponse) => void"
EXTRA_TYPES = f"""  /** Make an HTTP request and wait for the response. This stops the sketch meanwhile. */
  loadURL(request: {REQUEST}): OfHttpResponse;
  /** Make an HTTP request in the background. Calls the callback and `urlResponse()` with the response. Use `await` to get it instead. */
  loadURLAsync(request: {REQUEST}, callback?: {CALLBACK}): OfURLRequest;
  loadURLAsync(request: {REQUEST}, name: string | undefined, callback?: {CALLBACK}): OfURLRequest;
  /** Save a response to a file and wait for it. Only successful responses replace an existing file. */
  saveURLTo(request: {REQUEST}, path: string): OfHttpResponse;
  /** Save a response to a file in the background. */
  saveURLAsync(request: {REQUEST}, path: string, callback?: {CALLBACK}): OfURLRequest;
  /** Ignore the response of a request and do not save it. Code that awaits it does not continue. */
  removeURLRequest(request: OfURLRequest | number): void;
  removeAllURLRequests(): void;""".split("\n")


def policy(f):
    if f["name"] == "ofStopURLLoader":
        return "skip: prevents all later requests, use removeAllURLRequests"
    if f["name"] in ("ofURLResponseEvent", "ofRegisterURLNotification", "ofUnregisterURLNotification"):
        return "skip: native event, use callbacks or urlResponse"
    if f["name"] == "ofURLFileLoaderShutdown":
        return "skip: internal"
    return "written by hand"


def render(module, model, enums):
    return cpp.render(module, [], enums)
