#pragma once
#include "ofMain.h"
#include "helpers.h"
#include <algorithm>
#include <cmath>
#include <optional>
#ifdef TARGET_OSX
#include "ofAVFoundationGrabber.h"
#endif

namespace ofxChocVideo {

/// Shared by players and grabbers. The native classes read an empty list of textures
/// after close(), and return uninitialized pixels before the first frame.
template<typename Native>
struct Video : Native {
    void update() {
        Native::update();
        if (Native::isFrameNew()) hasFrame = true;
    }

    /// The current frame, or black pixels if there is none yet.
    const ofPixels& frame() {
        if (hasFrame) return Native::getPixels();
        const int w = Native::getWidth(), h = Native::getHeight();
        if (w < 1 || h < 1) {
            blank.clear();
        } else if (int(blank.getWidth()) != w || int(blank.getHeight()) != h) {
            blank.allocate(w, h, OF_PIXELS_RGB);
            blank.set(0);
        }
        return blank;
    }

    /// Reads one pixel without copying the frame. Black outside.
    ofColor pixelColor(double x, double y) {
        auto& pixels = frame();
        if (!pixels.isAllocated() || !(x >= 0) || !(y >= 0) || x >= pixels.getWidth() || y >= pixels.getHeight()) return ofColor(0);
        const auto format = pixels.getPixelFormat();
        return format < OF_PIXELS_GRAY || format > OF_PIXELS_BGRA ? ofColor(0) : pixels.getColor(size_t(x), size_t(y));
    }

    bool isDrawable() { return Native::isInitialized() && Native::isUsingTexture() && Native::getTexture().isAllocated(); }

    void close() {
        Native::close();
        hasFrame = false;
        auto& planes = Native::getTexturePlanes();
        if (planes.empty()) planes.resize(1);
    }

protected:
    bool hasFrame = false;

private:
    ofPixels blank;
};

struct Player : Video<ofVideoPlayer> {
    Player() = default;
    explicit Player(const of::filesystem::path& path) { load(path); }

    /// After a failure, the native function can return true and keep the earlier video.
    bool load(const of::filesystem::path& path) {
        close();
        if (!ofVideoPlayer::load(path)) {
            close();
            return false;
        }
        file = path;
        restore(OF_LOOP_NORMAL);
        return true;
    }

    void loadAsync(const of::filesystem::path& path) {
        close();
        ofVideoPlayer::loadAsync(path);
        file = path;
        async = true;
        restore(OF_LOOP_NONE);
    }

    of::filesystem::path getMoviePath() const { return file; }

    void close() {
        Video::close();
        file.clear();
        async = missed = false;
    }

    void update() {
#ifdef TARGET_OSX
        // The native player never allocates pixels for videos that load asynchronously.
        if (async && isLoaded() && getWidth() >= 1 && getHeight() >= 1) {
            const auto level = ofGetLogLevel("ofAVFoundationPlayer");
            ofSetLogLevel("ofAVFoundationPlayer", OF_LOG_SILENT);
            auto& pixels = getPlayer()->getPixels();
            ofSetLogLevel("ofAVFoundationPlayer", level);
            if (!pixels.isAllocated()) pixels.allocate(size_t(getWidth()), size_t(getHeight()), getPixelFormat());
            async = false;
        }
        const bool waiting = !hasFrame;
#endif
        Video::update();
        missed = false;
#ifdef TARGET_OSX
        // The native player can fetch the first frame outside update() and never report it.
        // Without this, a video that starts paused may have no pixels.
        if (waiting && !hasFrame && std::isfinite(ofVideoPlayer::getPosition())) {
            hasFrame = missed = true;
            if (isUsingTexture()) setUseTexture(true); // uploads the frame if the native player has no texture
        }
#endif
    }

    bool isFrameNew() const { return missed || ofVideoPlayer::isFrameNew(); }

    bool setPixelFormat(ofPixelFormat format) {
        getPlayer(); // knows the supported formats
        return ofVideoPlayer::setPixelFormat(format);
    }

    // The native player forgets these settings when it closes a video, and ignores them before the first one.
    void setVolume(float value) {
        volume = std::max(0.f, value);
        ofVideoPlayer::setVolume(*volume);
    }

    void setSpeed(float value) {
        speed = value;
        ofVideoPlayer::setSpeed(value);
    }

    float getSpeed() const { return isLoaded() ? ofVideoPlayer::getSpeed() : speed.value_or(1); }

    void setLoopState(ofLoopType value) {
        loop = value;
        ofVideoPlayer::setLoopState(value);
    }

    /// The native function reports OF_LOOP_PALINDROME as OF_LOOP_NORMAL.
    ofLoopType getLoopState() const { return loop.value_or(defaultLoop); }

    // Before the first frame, the native time is infinite.
    float getPosition() const {
        const float position = ofVideoPlayer::getPosition();
        return std::isfinite(position) ? position : 0;
    }

    int getCurrentFrame() const {
        return std::isfinite(ofVideoPlayer::getPosition()) ? std::max(0, ofVideoPlayer::getCurrentFrame()) : 0;
    }

    float getDuration() const {
        const float duration = ofVideoPlayer::getDuration();
        return std::isnan(duration) ? 0 : duration;
    }

    int getTotalNumFrames() const { return std::isfinite(ofVideoPlayer::getDuration()) ? ofVideoPlayer::getTotalNumFrames() : 0; }

private:
    of::filesystem::path file;
    std::optional<float> volume, speed;
    std::optional<ofLoopType> loop;
    ofLoopType defaultLoop = OF_LOOP_NONE;
    bool async = false;
    bool missed = false;

    void restore(ofLoopType nativeLoop) {
        defaultLoop = nativeLoop;
        if (volume) ofVideoPlayer::setVolume(*volume);
        if (speed) ofVideoPlayer::setSpeed(*speed);
        if (loop) ofVideoPlayer::setLoopState(*loop);
    }
};

struct Grabber : Video<ofVideoGrabber> {
    Grabber() { getGrabber(); } // other native functions need it
    ~Grabber() { close(); }

    bool isRunning() { return getGrabber()->isInitialized(); }

    bool setup(int w, int h) { return setup(w, h, isUsingTexture()); }

    /// The native function leaves an earlier session running.
    bool setup(int w, int h, bool useTexture) {
        close();
        ofVideoGrabber::setPixelFormat(format); // close() resets it
        return ofVideoGrabber::setup(w, h, useTexture);
    }

    bool setPixelFormat(ofPixelFormat value) {
#ifdef TARGET_OSX
        // The native grabber accepts formats with alpha, but delivers RGB or swaps red and blue.
        if (value != OF_PIXELS_RGB) return false;
#endif
        if (!ofVideoGrabber::setPixelFormat(value)) return false;
        format = value;
        return true;
    }

    /// A closed native grabber finds no devices.
    std::vector<ofVideoDevice> listDevices() const { return ofVideoGrabber().listDevices(); }

    void close() {
#ifdef TARGET_OSX
        // Closing does not wait for the camera thread. Let it finish copying a frame.
        auto* native = dynamic_cast<ofAVFoundationGrabber*>(getGrabber().get());
        if (native && native->isInitialized()) {
            native->bLock = true;
            ofSleepMillis(10);
        }
#endif
        Video::close();
    }

private:
    ofPixelFormat format = OF_PIXELS_RGB;
};

inline choc::value::Value devices(const std::vector<ofVideoDevice>& all) {
    auto result = choc::value::createEmptyArray();
    for (auto& d : all) {
        auto formats = choc::value::createEmptyArray();
        for (auto& f : d.formats) {
            auto rates = choc::value::createEmptyArray();
            for (float rate : f.framerates) rates.addArrayElement(double(rate));
            formats.addArrayElement(choc::value::createObject("", "width", f.width, "height", f.height, "framerates", rates));
        }
        result.addArrayElement(choc::value::createObject("", "id", d.id, "name", d.deviceName, "deviceName", d.deviceName,
            "hardwareName", d.hardwareName, "serialID", d.serialID, "bAvailable", d.bAvailable, "formats", formats));
    }
    return result;
}

} // namespace ofxChocVideo
