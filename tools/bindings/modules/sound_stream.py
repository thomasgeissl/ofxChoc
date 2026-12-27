"""Native object adapter for ofSoundStream."""
from emitters import objects
from model import Argument

NAME = "SoundStream"
CPP = "ofxChocSound::Stream"
TS = "OfSoundStream"
HEADER = "sound/ofSoundStream.h"
CLASS = "ofSoundStream"
VERTEX = "glm::vec3"
CLONE = False  # C++ copies share one stream.
INCLUDES = ("soundAccess.h",)
# The order of ofSoundDevice::Api.
APIS = ("unspecified", "default", "alsa", "pulse", "oss", "jack", "osx_core", "ms_wasapi", "ms_asio", "ms_ds")
RESULTS = {"uint64_t": ("number", None, "return toJS({});"),
           "std::vector<ofSoundDevice>": ("OfSoundDevice[]", "asDevices", "return ofxChocSound::devices({});")}
SETTINGS = ("sampleRate", "bufferSize", "numBuffers", "numInputChannels", "numOutputChannels", "inDevice", "outDevice", "api")

PRELUDE = f"""const apis = [{', '.join(f'"{a}"' for a in APIS)}];
const asDevices = list => list.map(d => ({{ ...d, api: apis[d.api] ?? "unspecified" }}));
const isInt = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
const isCount = v => isInt(v, 0, 4294967295);
const deviceID = d => d === undefined ? -1 : Number.isInteger(d) ? d : d?.deviceID;
const settings = s => {{
    if (!s || typeof s !== "object") return null;
    const api = s.api ?? s.inDevice?.api ?? s.outDevice?.api ?? "unspecified";
    const v = [s.sampleRate ?? 44100, s.bufferSize ?? 256, s.numBuffers ?? 4, s.numInputChannels ?? 0, s.numOutputChannels ?? 0,
               deviceID(s.inDevice), deviceID(s.outDevice), apis.indexOf(api)];
    return isInt(v[0], 1, 1000000) && isInt(v[1], 1, 65536) && isInt(v[2], 1, 1024) && isInt(v[3], 0, 1024) && isInt(v[4], 0, 1024) &&
        v[3] + v[4] > 0 && isInt(v[5], -1, 2147483647) && isInt(v[6], -1, 2147483647) && v[7] >= 0 ? v : null;
}};""".split("\n")

EXTRA_NATIVE = [line for name in ("getInputSamples", "getInputRMS", "getLastOutputSamples", "getLastOutputRMS")
                for line in objects.register(f"_of{NAME}_{name}", 1,
                    [f"return {'toJS(' if name.endswith('RMS') else ''}object(store, v[0]).{name}(){')' if name.endswith('RMS') else ''};"])]
EXTRA_NATIVE += objects.register(f"_of{NAME}_push", 2, ["if (v[1] && v[1]->isArray()) object(store, v[0]).push(*v[1]);", "return {};"])

EXTRA_JS = """    setupInput(sampleRate = 44100, bufferSize = 512, numInputChannels = 1) { return this.setup({ sampleRate, bufferSize, numInputChannels }); }
    setupOutput(sampleRate = 44100, bufferSize = 512, numOutputChannels = 2) { return this.setup({ sampleRate, bufferSize, numOutputChannels }); }
    pushOutputSamples(samples) {
        if (!Array.isArray(samples) && !(samples instanceof Float32Array) && !(samples instanceof Float64Array))
            throw new TypeError("Invalid arguments for SoundStream.pushOutputSamples");
        _ofSoundStream_push(this.#id, Array.from(samples));
        return this;
    }
    getInputSamples() { return _ofSoundStream_getInputSamples(this.#id); }
    getInputRMS() { return _ofSoundStream_getInputRMS(this.#id); }
    getLastOutputSamples() { return _ofSoundStream_getLastOutputSamples(this.#id); }
    getLastOutputRMS() { return _ofSoundStream_getLastOutputRMS(this.#id); }""".split("\n")

EXTRA_TYPES = """  /** Same as setup() with numInputChannels. The defaults are 44100, 512 and 1. */
  setupInput(sampleRate?: number, bufferSize?: number, numChannels?: number): boolean;
  /** Same as setup() with numOutputChannels. The defaults are 44100, 512 and 2. */
  setupOutput(sampleRate?: number, bufferSize?: number, numChannels?: number): boolean;
  /** Queue interleaved samples for the output. Samples that do not fit are dropped. */
  pushOutputSamples(samples: readonly number[] | Float32Array | Float64Array): this;
  /** The latest input buffer with interleaved channels. */
  getInputSamples(): number[];
  getInputRMS(): number;
  /** The buffer that was played last, with interleaved channels. */
  getLastOutputSamples(): number[];
  getLastOutputRMS(): number;""".split("\n")


def policy(f):
    name = f["name"]
    if f["deprecated"]:
        return "skip: deprecated"
    if name in ("getSoundStream", "setSoundStream"):
        return "skip: native streams are not exposed"
    if name in ("setInput", "setOutput"):
        return "skip: scripts cannot run on the audio thread"
    return "native method"


def argument(param, var, offset, enums):
    base = param["type"].removeprefix("const ").removesuffix(" &")
    slot = f"v[{offset}]"
    if base == "ofSoundStreamSettings":
        values = ", ".join(f"fromJS<int>(v[{offset + i}])" for i in range(len(SETTINGS)))
        return Argument("OfSoundStreamSettings", f"({var} = settings({var}))", [f"{var}[{i}]" for i in range(len(SETTINGS))],
                        f"ofxChocSound::settings({values})")
    if base.endswith("Api"):
        return Argument("OfSoundApi", f"apis.includes({var})", [f"apis.indexOf({var})"], f"ofSoundDevice::Api(fromJS<int>({slot}))")
    if base == "std::string":
        return Argument("string", f'typeof {var} === "string"', [var], f"fromJS<std::string>({slot})")
    if base == "unsigned int":
        return Argument("number", f"isCount({var})", [var], f"fromJS<unsigned int>({slot})")
    return None


def prepare(name):
    if name == "getMatchingDevices":
        return ["a = Array.from(a, (v, i) => v === undefined && (i === 1 || i === 2) ? 4294967295 : v);"]
    return []


def check(f, param, var):
    return ""


def before(f):
    return []


def after(f):
    return []


def render(module, model, enums):
    return objects.render(module, model, enums)
