#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include "generatedPixels.h"
#include <stdexcept>

// Copies pixels between of.Pixels and the handwritten classes.
namespace ofxChocPixels {

template<typename T>
T& find(ObjectStore<T>& store, const choc::value::Value* id) {
    if (auto* object = store.get(int(numVal(id, -1)))) return *object;
    throw std::runtime_error("Object was destroyed");
}

inline choc::value::Value share(ObjectStore<ofPixels>& store, const ofPixels& pixels) {
    // Copying planar video formats would overrun the native allocation.
    if (pixels.isAllocated() && (pixels.getPixelFormat() < OF_PIXELS_GRAY || pixels.getPixelFormat() > OF_PIXELS_BGRA))
        throw std::runtime_error("Pixel format " + ofToString(pixels.getPixelFormat()) + " is not supported");
    return toJS(store.add(std::make_shared<ofPixels>(pixels)));
}

inline void bind(choc::javascript::Context& ctx, ObjectStore<ofPixels>& store,
                 ObjectStore<ofVideoPlayer>& players, ObjectStore<ofVideoGrabber>& grabbers) {
    ctx.registerFunction("_ofxChoc_videoplayer_getPixels", [&store, &players](choc::javascript::ArgumentList v) -> choc::value::Value {
        return share(store, find(players, v[0]).getPixels());
    });
    ctx.registerFunction("_ofxChoc_videograbber_getPixels", [&store, &grabbers](choc::javascript::ArgumentList v) -> choc::value::Value {
        return share(store, find(grabbers, v[0]).getPixels());
    });
    ctx.run(R"(
VideoPlayer.prototype.getPixels = function() { return _ofPixels_wrap(_ofxChoc_videoplayer_getPixels(this._id)); };
VideoGrabber.prototype.getPixels = function() { return _ofPixels_wrap(_ofxChoc_videograbber_getPixels(this._id)); };
)");
}

} // namespace ofxChocPixels
