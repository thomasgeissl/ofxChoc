// Run with ofJsRuntime -f ofJsRuntime/tests/sound.js
// sound.wav is a tone of one second, mono, at 22050 Hz. The test plays it with volume 0 and
// sends very quiet samples to the output. It does not open a microphone.
function check(value, label) {
    if (!value) {
        of.exit(1);
        throw Error(label);
    }
}
const message = f => { try { f(); } catch (e) { return e.message; } return ""; };
const P = of.SoundPlayer, S = of.SoundStream, FILE = __dirname + "/sound.wav", SELF = __dirname + "/sound.js";
const near = (a, b, d = 0.08) => Math.abs(a - b) <= d;
const rejects = calls => { for (const f of calls) check(message(f).startsWith("Invalid"), "accepted " + f); };

function player() {
    const p = new P();
    const empty = label => {
        check(!p.isLoaded() && !p.isPlaying() && p.getPosition() === 0 && p.getPositionMS() === 0 && p.getDuration() === 0 && p.getDurationMS() === 0, label + " state");
        check(p.play().setPaused(true).setPaused(false).setPosition(0.5).setPositionMS(100).stop() === p && !p.isPlaying(), label + " calls");
    };
    empty("new");
    check(p.getVolume() === 1 && p.getPan() === 0 && p.getSpeed() === 1, "defaults");
    check(p.setVolume(-1).getVolume() === 0 && p.setPan(-3).getPan() === -1 && p.setPan(0.5).setSpeed(2).getSpeed() === 2 && p.setLoop().setLoop(false).setMultiPlay().setMultiPlay(false) === p, "settings");
    check(!p.load("no-such-sound.wav") && !p.load(SELF), "failed load");
    empty("failed load");
    check(p.load(FILE) && p.isLoaded() && p.getDuration() === 1 && p.getDurationMS() === 1000 && !p.isPlaying(), "load");
    check(p.getVolume() === 0 && p.getPan() === 0.5 && p.getSpeed() === 2, "settings are kept");
    check(!p.load("no-such-sound.wav"), "failed load after a sound");
    empty("failed load after a sound");
    check(p.load(FILE, true) && p.unload().unload() === p, "unload");
    empty("unloaded");
    rejects([() => new P(1), () => p.load(), () => p.load(1), () => p.load("a", 1), () => p.setVolume(), () => p.setVolume(NaN), () => p.setPan("a"), () => p.setSpeed(Infinity), () => p.setLoop(1),
             () => p.setPaused(), () => p.setPosition(NaN), () => p.setPositionMS("a"), () => p.play(1)]);
    p.destroy();
    p.destroy();
    check(message(() => p.play()) === "SoundPlayer was destroyed", "destroyed player");
}

function stream() {
    const s = new S();
    const devices = s.getDeviceList(), keys = "api,deviceID,inputChannels,isDefaultInput,isDefaultOutput,name,outputChannels,sampleRates";
    check(devices.every(d => Object.keys(d).sort().join() === keys && d.api === "default" && typeof d.name === "string" && Array.isArray(d.sampleRates)), "devices");
    check(s.getDeviceList("default").length === devices.length && s.getMatchingDevices("").length === devices.length && s.getMatchingDevices("no such device").length === 0, "matching devices");
    check(devices.every(d => s.getMatchingDevices(d.name, d.inputChannels, d.outputChannels).some(e => e.deviceID === d.deviceID) &&
                             s.getMatchingDevices(d.name, undefined, d.outputChannels, "default").some(e => e.deviceID === d.deviceID)), "matching channels");
    const idle = label => check(s.start().stop().close() === s && s.getInputSamples().length === 0 && s.getLastOutputSamples().length === 0 && s.getInputRMS() === 0 && s.getLastOutputRMS() === 0 && s.getTickCount() === 0, label);
    idle("new stream");
    check(!s.setup({ numOutputChannels: 1000 }) && !s.setup({ numOutputChannels: 2, outDevice: 2000000000 }) && !s.setup({ numInputChannels: 1, inDevice: { deviceID: 2000000000 } }), "bad setup");
    idle("failed stream");
    rejects([() => new S(1), () => s.setup(), () => s.setup({}), () => s.setup({ numOutputChannels: -1 }), () => s.setup({ numOutputChannels: 1.5 }), () => s.setup({ numOutputChannels: 2, bufferSize: 0 }),
             () => s.setup({ numOutputChannels: 2, sampleRate: "a" }), () => s.setup({ numOutputChannels: 2, api: "a" }), () => s.setup({ numOutputChannels: 2, outDevice: {} }), () => s.setupOutput(44100, 512, 0),
             () => s.getDeviceList("a"), () => s.getMatchingDevices(), () => s.getMatchingDevices("a", -1), () => s.pushOutputSamples(), () => s.pushOutputSamples(1), () => s.pushOutputSamples("ab")]);
    s.destroy();
    check(message(() => s.stop()) === "SoundStream was destroyed", "destroyed stream");
    return devices.some(d => d.isDefaultOutput);
}

// Playback takes several frames. Each step runs until it returns true.
const p = new P().setVolume(0), s = new S();
let since = 0, position = 0, ticks = 0, seen = 0;
const mark = () => { since = of.getElapsedTimef(); return true; };
const waited = seconds => of.getElapsedTimef() - since >= seconds;
const steps = [
    () => { check(p.load(FILE) && p.play().isPlaying(), "play"); return mark(); },
    () => p.getPosition() > 0.2,
    () => {
        check(near(p.getPosition(), of.getElapsedTimef() - since, 0.2) && near(p.getPositionMS() / 1000, p.getPosition()), "position");
        position = p.setPaused(true).getPosition();
        check(position > 0.2 && !p.isPlaying(), "pause");
        return mark();
    },
    () => waited(0.2),
    () => { check(p.getPosition() === position && near(p.setPaused(false).getPosition(), position) && p.isPlaying(), "resume"); return mark(); },
    () => waited(0.1),
    () => {
        check(near(p.getPosition(), position + 0.1, 0.15), "position after pause " + p.getPosition());
        check(near(p.setPosition(0.7).getPosition(), 0.7) && p.isPlaying(), "seek");
        check(near(p.setPositionMS(300).getPosition(), 0.3) && near(p.setPositionMS(-5).getPosition(), 0) && near(p.setPosition(0.8).getPosition(), 0.8), "seek in milliseconds");
        return mark();
    },
    () => !p.isPlaying(), // the rest of the sound plays once
    () => {
        check(of.getElapsedTimef() - since < 0.8 && p.getPosition() === 0, "end of sound");
        check(!p.play().setPosition(1).isPlaying(), "seek to the end");
        p.play().setPaused(true).setPosition(0.6);
        check(near(p.getPosition(), 0.6, 0.001) && near(p.setPaused(false).getPosition(), 0.6), "seek while paused");
        check(near(p.setPaused(true).play().getPosition(), 0) && !p.stop().isPlaying() && p.getPosition() === 0, "play while paused");
        check(!p.play().setPaused(true).stop().setPaused(false).isPlaying(), "stop while paused");
        p.setLoop().play().setPosition(0.75);
        return mark();
    },
    () => waited(1.5),
    () => {
        check(p.isPlaying() && near(p.getPosition(), 0.25, 0.2), "loop " + p.getPosition());
        p.setLoop(false).setMultiPlay().stop().play().play().play();
        check(p.isPlaying() && p.setPaused(true).isPlaying() && !p.stop().isPlaying(), "several copies");
        return mark();
    },
    () => {
        check(s.pushOutputSamples([0.001, NaN, "a", 0.002]).setup({ sampleRate: 44100, bufferSize: 500, numOutputChannels: 2 }), "setup output");
        check(s.getSampleRate() === 44100 && s.getBufferSize() === 512 && s.getNumOutputChannels() === 2 && s.getNumInputChannels() === 0 && s.getInputSamples().length === 0, "stream settings");
        s.stop();
        ticks = s.getTickCount();
        return mark();
    },
    () => waited(0.1),
    () => { check(ticks > 0 && s.getTickCount() === ticks, "stop"); s.pushOutputSamples(new Float32Array(3000).fill(0.001)).start(); return true; },
    () => near(s.getLastOutputRMS(), 0.001, 0.00001),
    () => {
        check(s.getLastOutputSamples().length % 2 === 0 && s.getLastOutputSamples().length > 0, "output samples");
        s.stop().pushOutputSamples(Array.from({ length: 40001 }, (_, i) => i % 2 ? -0.001 : 0.0005)).pushOutputSamples([1]).start(); // too many
        return true;
    },
    () => {
        const last = s.getLastOutputSamples();
        if (last.length && near(last[0], 0.0005, 1e-6)) {
            seen++;
            check(near(last[1], -0.001, 1e-6), "channels stay in order");
        }
        return seen > 0 && s.getLastOutputRMS() === 0;
    },
    () => {
        // Another sample rate interrupts the native player, which must continue.
        p.setLoop().setMultiPlay(false).play();
        check(s.setupOutput(48000, 256, 1) && s.getSampleRate() === 48000 && s.getBufferSize() === 256 && s.getNumOutputChannels() === 1 && s.setupOutput(), "setup again");
        return mark();
    },
    () => waited(0.5),
    () => { position = p.getPosition(); return p.isPlaying(); },
    () => p.getPosition() !== position,
    () => {
        check(p.setPosition(0.5).isPlaying() && near(p.getPosition(), 0.5) && !p.stop().isPlaying(), "after a device change");
        // Destroyed and collected while playing.
        for (let i = 0; i < 5; i++) {
            const other = new P().setVolume(0);
            other.load(FILE);
            other.setMultiPlay().play().play().setPaused(i % 2 === 0);
            if (i > 2) other.destroy();
            const output = new S();
            check(output.setupOutput(), "several streams");
            output.pushOutputSamples([0, 0]);
            if (i > 2) output.destroy();
        }
        check(s.close().getLastOutputSamples().length === 0 && s.start().stop() === s, "close");
        return mark();
    },
    () => waited(0.4),
];

let step = 0, frames = 0;
function draw() {
    if (!frames++) {
        player();
        if (!stream()) {
            console.log("No sound output, playback is not tested");
            step = steps.length;
        }
    }
    if (step < steps.length && steps[step]()) step++;
    check(of.getElapsedTimef() < 50, "step " + step + " takes too long");
    if (step < steps.length) return;
    console.log("SOUND PASS");
    of.exit();
}
