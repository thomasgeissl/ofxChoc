#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include "generatedPixels.h"
#include <stdexcept>

// Copies pixels between of.Pixels and other classes.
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

} // namespace ofxChocPixels
