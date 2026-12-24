#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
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

inline void bind(choc::javascript::Context& ctx, ObjectStore<ofPixels>& store, ObjectStore<ofImage>& images,
                 ObjectStore<ofFbo>& fbos, ObjectStore<ofVideoPlayer>& players, ObjectStore<ofVideoGrabber>& grabbers) {
    ctx.registerFunction("_ofxChoc_image_getPixels", [&store, &images](choc::javascript::ArgumentList v) -> choc::value::Value {
        return share(store, std::as_const(find(images, v[0])).getPixels());
    });
    ctx.registerFunction("_ofxChoc_image_setFromPixels", [&store, &images](choc::javascript::ArgumentList v) -> choc::value::Value {
        auto& image = find(images, v[0]);
        ofPixels pixels = find(store, v[1]);
        if (!pixels.isAllocated()) throw std::runtime_error("Pixels are not allocated");
        // Images support only gray, RGB and RGBA.
        if (pixels.getPixelFormat() == OF_PIXELS_BGR || pixels.getPixelFormat() == OF_PIXELS_BGRA) pixels.swapRgb();
        if (pixels.getPixelFormat() == OF_PIXELS_GRAY_ALPHA) ofxChocGenerated::pixels::setNumChannels(pixels, 4);
        image.setFromPixels(pixels);
        return {};
    });
    ctx.registerFunction("_ofxChoc_fbo_readToPixels", [&store, &fbos](choc::javascript::ArgumentList v) -> choc::value::Value {
        auto& fbo = find(fbos, v[0]);
        auto& pixels = find(store, v[1]);
        if (!fbo.isAllocated()) throw std::runtime_error("Fbo is not allocated");
        if (ofGetImageTypeFromGLType(fbo.getTexture().getTextureData().glInternalFormat) == OF_IMAGE_UNDEFINED)
            throw std::runtime_error("Fbo format cannot be read as pixels");
        fbo.readToPixels(pixels);
        return {};
    });
    ctx.registerFunction("_ofxChoc_videoplayer_getPixels", [&store, &players](choc::javascript::ArgumentList v) -> choc::value::Value {
        return share(store, find(players, v[0]).getPixels());
    });
    ctx.registerFunction("_ofxChoc_videograbber_getPixels", [&store, &grabbers](choc::javascript::ArgumentList v) -> choc::value::Value {
        return share(store, find(grabbers, v[0]).getPixels());
    });
    ctx.run(R"(
Image.prototype.getPixels = function() { return _ofPixels_wrap(_ofxChoc_image_getPixels(this._id)); };
Image.prototype.setFromPixels = function(pixels) {
    if (!(pixels instanceof Pixels)) throw new TypeError("Image.setFromPixels needs of.Pixels");
    _ofxChoc_image_setFromPixels(this._id, _ofPixels_id(pixels));
    return this;
};
Fbo.prototype.readToPixels = function(pixels = new Pixels()) {
    if (!(pixels instanceof Pixels)) throw new TypeError("Fbo.readToPixels needs of.Pixels");
    _ofxChoc_fbo_readToPixels(this._id, _ofPixels_id(pixels));
    return pixels;
};
VideoPlayer.prototype.getPixels = function() { return _ofPixels_wrap(_ofxChoc_videoplayer_getPixels(this._id)); };
VideoGrabber.prototype.getPixels = function() { return _ofPixels_wrap(_ofxChoc_videograbber_getPixels(this._id)); };
)");
}

} // namespace ofxChocPixels
