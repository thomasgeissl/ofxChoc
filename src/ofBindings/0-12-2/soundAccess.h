#pragma once
#include "ofMain.h"
#include "helpers.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <mutex>
#include <optional>
#include <vector>
#ifdef OF_SOUND_PLAYER_AV_ENGINE
#include "ofAVEngineSoundPlayer.h"
#include <CoreFoundation/CoreFoundation.h>
#include <objc/message.h>
#endif

namespace ofxChocSound {

#ifdef OF_SOUND_PLAYER_AV_ENGINE
/// Reaches the Objective-C object behind the native player on macOS.
struct Engine : ofAVEngineSoundPlayer {
    template<typename Result = void, typename... Args>
    static Result send(void* object, const char* name, Args... args) {
        return reinterpret_cast<Result (*)(void*, SEL, Args...)>(objc_msgSend)(object, sel_registerName(name), args...);
    }

    void* main() { return getAVEnginePlayer(); }
    void* node() { return main() ? send<void*>(main(), "soundPlayer") : nullptr; }
    /// Stays true while a changed audio device interrupts the sound.
    bool isMainActive() { return main() && send<bool>(main(), "bIsPlaying"); }
    bool isMainPlaying() {
        return main() && send<signed char>(main(), "isPlaying") && send<signed char>(send<void*>(main(), "engine"), "isRunning");
    }

    /// The time since playFrom() or play(), without the offset that the native player adds.
    /// It is negative until the first sample plays, and continues to grow when a sound repeats.
    float elapsed() {
        const double rate = outputRate();
        return send<float>(main(), "positionSeconds") - (rate > 0 ? float(send<int64_t>(main(), "startedSampleOffset") / rate) : 0);
    }

    /// Unlike the native function, this also discards what a paused sound has left to play.
    void stopMain() {
        if (!main()) return;
        send(main(), "stop");
        if (node()) send(node(), "stop");
    }

    /// The caller stops the sound before.
    void playFrom(float seconds) {
        send(main(), "play:", seconds);
        send(main(), "setStartedSampleOffset:", int64_t(std::llround(seconds * outputRate())));
    }

    /// After the audio device changes, the native player waits for an event that exists only
    /// on iOS, and never plays or stops again. Returns true if the main sound was reconnected.
    bool reconnect() {
        for (auto& item : mMultiplayerSoundPlayers) {
#ifdef __OBJC__
            void* extra = (__bridge void*)item;
#else
            void* extra = item;
#endif
            if (extra && send<bool>(extra, "isConfigChangePending")) resume(extra);
        }
        if (!main() || !send<bool>(main(), "isConfigChangePending")) return false;
        resume(main());
        return true;
    }

private:
    /// The sample rate of the player time, which can differ from the one of the file.
    double outputRate() {
        void* format = node() ? send<void*>(node(), "outputFormatForBus:", (unsigned long)0) : nullptr;
        return format ? send<double>(format, "sampleRate") : 0;
    }

    static void resume(void* player) {
        send(player, "setIsConfigChangePending:", false);
        send(player, "setBInterruptedWhileRunning:", (signed char)0);
        send(player, "startEngine");
        send(player, "makeEngineConnections");
    }
};
#endif

struct Player : ofSoundPlayer {
#ifdef OF_SOUND_PLAYER_AV_ENGINE
    Player() : engine(std::make_shared<Engine>()) {
        setPlayer(engine);
        listener = ofEvents().update.newListener([this](ofEventArgs&) { follow(); }, OF_EVENT_ORDER_BEFORE_APP);
    }
#endif
    ~Player() { unload(); }

    /// A failed load leaves no sound. The native player forgets the settings of an earlier sound.
    bool load(const of::filesystem::path& path, bool stream = false) {
        unload();
        if (!ofSoundPlayer::load(path, stream)) {
            unload();
            return false;
        }
        ofSoundPlayer::setVolume(volume);
        ofSoundPlayer::setPan(pan);
        ofSoundPlayer::setSpeed(speed);
        ofSoundPlayer::setLoop(loop);
        ofSoundPlayer::setMultiPlay(multiPlay);
        return true;
    }

    void setVolume(float value) { ofSoundPlayer::setVolume(volume = std::max(0.f, value)); }
    void setPan(float value) { ofSoundPlayer::setPan(pan = ofClamp(value, -1, 1)); }
    void setSpeed(float value) { ofSoundPlayer::setSpeed(speed = value); }
    void setLoop(bool value) { ofSoundPlayer::setLoop(loop = value); }
    void setMultiPlay(bool value) { ofSoundPlayer::setMultiPlay(multiPlay = value); }
    float getVolume() const { return volume; }
    float getPan() const { return pan; }
    float getSpeed() const { return isLoaded() ? ofSoundPlayer::getSpeed() : speed; }

#ifdef OF_SOUND_PLAYER_AV_ENGINE
    void unload() {
        engine->reconnect();
        reset();
        ofSoundPlayer::unload();
    }

    void play() {
        follow();
        if (!(getDuration() > 0)) return; // the native player crashes
        if (paused) engine->stopMain();
        if (!multiPlay || !engine->isMainPlaying()) reset();
        ofSoundPlayer::play();
    }

    void stop() {
        engine->reconnect();
        reset();
        engine->stopMain();
        ofSoundPlayer::stop();
    }

    /// The native function plays the rest of the sound and then all of it again.
    void setPaused(bool value) {
        follow();
        if (value && !paused && engine->isMainActive()) {
            last = seconds();
            paused = true;
            ofSoundPlayer::setPaused(true);
        } else if (!value && paused) {
            start(last);
        }
    }

    /// The native functions restart the sound from the beginning.
    void setPosition(float position) { seek(ofClamp(position, 0, 1) * getDuration()); }
    void setPositionMS(int ms) { seek(ms / 1000.f); }

    float getPosition() const {
        const float duration = getDuration();
        return duration > 0 ? ofClamp(seconds() / duration, 0, 1) : 0;
    }

    int getPositionMS() const { return int(seconds() * 1000); }
    bool isPlaying() const { return engine->isMainActive() || ofSoundPlayer::isPlaying(); }

private:
    std::shared_ptr<Engine> engine;
    ofEventListener listener;
    bool paused = false;
    float first = 0, last = 0; // seconds, where the sound started and where it was at the last update

    void reset() {
        paused = false;
        first = last = 0;
    }

    float seconds() const {
        if (!engine->isMainPlaying()) return paused || engine->isMainActive() ? last : 0;
        const float time = first + std::max(0.f, engine->elapsed()), duration = getDuration();
        return loop && duration > 0 ? std::fmod(time, duration) : std::min(time, duration);
    }

    void seek(float to) {
        follow();
        to = std::max(0.f, to);
        if (paused) last = std::min(to, getDuration());
        else if (engine->isMainActive()) start(to);
    }

    void start(float from) {
        engine->stopMain();
        reset();
        if (from > getDuration() - 0.001f) {
            if (!loop) return;
            from = 0;
        }
        if (!(getDuration() > 0)) return;
        engine->playFrom(from);
        first = last = from;
    }

    void follow() {
        if (engine->reconnect() && engine->isMainActive()) start(last);
        else last = seconds();
    }
#endif

    float volume = 1, pan = 0, speed = 1;
    bool loop = false, multiPlay = false;
};

/// Scripts cannot run on the audio thread. This keeps the latest input for them
/// and plays the samples that they push into a queue.
struct Stream : ofSoundStream, ofBaseSoundInput, ofBaseSoundOutput {
    ~Stream() { ofSoundStream::close(); } // before the buffers go away

    bool setup(ofSoundStreamSettings settings) {
        close();
        const size_t in = settings.numInputChannels * settings.bufferSize, out = settings.numOutputChannels * settings.bufferSize;
        input.assign(in, 0);
        output.assign(out, 0);
        channels = std::max<size_t>(1, settings.numOutputChannels);
        // The queue holds at least 16384 stereo frames.
        queue.assign(std::max<size_t>(32768, out * 4), 0);
        if (settings.numInputChannels) settings.setInListener(this);
        if (settings.numOutputChannels) settings.setOutListener(this);
        started = false;
        if (hasChannels(settings) && ofSoundStream::setup(settings) && isRunning()) return true;
        close();
        return false;
    }

    // Another header defines DEFAULT as a macro, so the default API is written as a number.
    std::vector<ofSoundDevice> getDeviceList(ofSoundDevice::Api api = ofSoundDevice::Api(1)) const {
        auto all = ofSoundStream::getDeviceList(api);
#ifdef TARGET_OSX
        // RtAudio returns names in the legacy encoding of the system.
        for (auto& device : all)
            if (auto text = CFStringCreateWithCString(nullptr, device.name.c_str(), CFStringGetSystemEncoding())) {
                std::vector<char> utf8(device.name.size() * 4 + 1);
                if (CFStringGetCString(text, utf8.data(), utf8.size(), kCFStringEncodingUTF8)) device.name = utf8.data();
                CFRelease(text);
            }
#endif
        return all;
    }

    std::vector<ofSoundDevice> getMatchingDevices(const std::string& name, unsigned int in = UINT_MAX, unsigned int out = UINT_MAX,
                                                  ofSoundDevice::Api api = ofSoundDevice::Api(1)) const {
        auto all = getDeviceList(api);
        std::erase_if(all, [&](auto& d) {
            return d.name.find(name) == std::string::npos || (in != UINT_MAX && d.inputChannels != in) || (out != UINT_MAX && d.outputChannels != out);
        });
        return all;
    }

    void close() {
        ofSoundStream::close();
        std::lock_guard<std::mutex> lock(mutex);
        first = count = 0;
        inputRMS = outputRMS = 0;
        input.clear();
        output.clear();
    }

    /// Drops what does not fit, in whole frames.
    void push(const choc::value::Value& samples) {
        std::lock_guard<std::mutex> lock(mutex);
        size_t n = samples.size();
        const size_t room = queue.size() - count;
        if (n > room) n = room - std::min(room, (count + room) % channels);
        for (size_t i = 0; i < n; ++i) {
            const auto element = samples[uint32_t(i)];
            const double value = element.isFloat() || element.isInt() ? element.getWithDefault<double>(0) : 0;
            queue[(first + count++) % queue.size()] = std::isfinite(value) ? float(value) : 0;
        }
    }

    void audioIn(ofSoundBuffer& buffer) override {
        std::lock_guard<std::mutex> lock(mutex);
        started = true;
        input.assign(buffer.getBuffer().begin(), buffer.getBuffer().end());
        inputRMS = rms(input);
    }

    void audioOut(ofSoundBuffer& buffer) override {
        std::lock_guard<std::mutex> lock(mutex);
        started = true;
        auto& samples = buffer.getBuffer();
        for (auto& sample : samples) {
            sample = count ? queue[first] : 0;
            if (count) {
                first = (first + 1) % queue.size();
                --count;
            }
        }
        output.assign(samples.begin(), samples.end());
        outputRMS = rms(output);
    }

    choc::value::Value getInputSamples() { return copy(input); }
    choc::value::Value getLastOutputSamples() { return copy(output); }
    float getInputRMS() { return read(inputRMS); }
    float getLastOutputRMS() { return read(outputRMS); }

private:
    std::mutex mutex;
    std::vector<float> input, output, queue = std::vector<float>(32768);
    size_t first = 0, count = 0, channels = 1;
    float inputRMS = 0, outputRMS = 0;

    std::atomic<bool> started { false };

    /// RtAudio 6 reports errors through return values, which the native setup() ignores.
    /// This finds missing devices and channels at once.
    static bool hasChannels(const ofSoundStreamSettings& settings) {
#ifdef OF_RTAUDIO
        const auto all = ofSoundStream().getDeviceList(settings.getApi());
        const auto find = [&](const ofSoundDevice* device, size_t needed, auto count, auto isDefault) {
            if (!needed) return true;
            for (auto& d : all)
                if (device ? d.deviceID == device->deviceID : d.*isDefault) return d.*count >= needed;
            return false;
        };
        if (!find(settings.getInDevice(), settings.numInputChannels, &ofSoundDevice::inputChannels, &ofSoundDevice::isDefaultInput) ||
            !find(settings.getOutDevice(), settings.numOutputChannels, &ofSoundDevice::outputChannels, &ofSoundDevice::isDefaultOutput)) {
            ofLogError("SoundStream") << "setup(): no device with " << settings.numInputChannels << " input and "
                                      << settings.numOutputChannels << " output channels";
            return false;
        }
#endif
        return true;
    }

    /// Finds other errors, such as an unsupported sample rate, because the audio thread stays silent.
    /// Some wireless devices need more than a second to start.
    bool isRunning() {
#ifdef OF_RTAUDIO
        for (int i = 0; !started && i < 600; ++i) ofSleepMillis(5);
        if (!started) ofLogError("SoundStream") << "setup(): the device did not start";
        return started;
#else
        return true;
#endif
    }

    static float rms(const std::vector<float>& samples) {
        double sum = 0;
        for (float s : samples) sum += double(s) * s;
        return samples.empty() ? 0 : float(std::sqrt(sum / samples.size()));
    }

    template<typename T> T read(const T& value) {
        std::lock_guard<std::mutex> lock(mutex);
        return value;
    }

    choc::value::Value copy(const std::vector<float>& samples) {
        const auto now = read(samples);
        return choc::value::createArray(uint32_t(now.size()), [&](uint32_t i) { return double(now[i]); });
    }
};

inline choc::value::Value devices(const std::vector<ofSoundDevice>& all) {
    auto result = choc::value::createEmptyArray();
    for (auto& d : all) {
        auto rates = choc::value::createEmptyArray();
        for (auto rate : d.sampleRates) rates.addArrayElement(double(rate));
        result.addArrayElement(choc::value::createObject("", "api", int(d.api), "deviceID", d.deviceID, "name", d.name,
            "inputChannels", int(d.inputChannels), "outputChannels", int(d.outputChannels),
            "isDefaultInput", d.isDefaultInput, "isDefaultOutput", d.isDefaultOutput, "sampleRates", rates));
    }
    return result;
}

/// A device ID of -1 selects the default device.
inline ofSoundStreamSettings settings(int sampleRate, int bufferSize, int numBuffers, int in, int out, int inDevice, int outDevice, int api) {
    ofSoundStreamSettings s;
    s.sampleRate = sampleRate;
    s.bufferSize = bufferSize;
    s.numBuffers = numBuffers;
    s.numInputChannels = in;
    s.numOutputChannels = out;
    s.setApi(ofSoundDevice::Api(api));
    ofSoundDevice device;
    device.api = s.getApi();
#ifdef TARGET_LINUX
    // ALSA has a device with this name that follows the system settings.
    if ((in && inDevice < 0) || (out && outDevice < 0)) {
        const auto found = ofSoundStream().getMatchingDevices("default", UINT_MAX, UINT_MAX, device.api);
        if (!found.empty()) {
            if (in && inDevice < 0) inDevice = found[0].deviceID;
            if (out && outDevice < 0) outDevice = found[0].deviceID;
        }
    }
#endif
    if (inDevice >= 0) {
        device.deviceID = inDevice;
        s.setInDevice(device);
    }
    if (outDevice >= 0) {
        device.deviceID = outDevice;
        s.setOutDevice(device);
    }
    return s;
}

} // namespace ofxChocSound
