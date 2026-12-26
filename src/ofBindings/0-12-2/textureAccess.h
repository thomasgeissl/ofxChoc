#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "fboStore.h"
#include "fontAccess.h"
#include "generatedTexture.h"
#include "pixelAccess.h"
#include "shaderStore.h"
#include "textureStore.h"
#include "videoAccess.h"

// Connects of.Texture to the classes that contain or use textures.
namespace ofxChocTextures {

template<typename T>
std::shared_ptr<T> shared(const ObjectStore<T>& store, const choc::value::Value* id) {
    auto it = store.items.find(int(numVal(id, -1)));
    if (it == store.items.end()) throw std::runtime_error("Object was destroyed");
    return it->second;
}

/// Views do not keep videos alive, so that destroy() still stops a video.
template<typename T>
std::shared_ptr<T> locked(const std::weak_ptr<T>& weak, const std::string& owner) {
    if (auto object = weak.lock()) return object;
    throw std::runtime_error(owner + " was destroyed");
}

/// Native video objects read an empty list if no video is open.
template<typename Video, typename GetSource>
Store::View videoView(std::string owner, std::weak_ptr<Video> weak, GetSource source) {
    return { owner, [=]() -> ofTexture* {
        auto video = locked(weak, owner);
        if (auto* texture = source(*video)->getTexturePtr()) return texture;
        auto& planes = video->getTexturePlanes();
        return planes.empty() ? nullptr : &planes.front();
    }, [=] { return source(*locked(weak, owner))->getTexturePtr() != nullptr; } };
}

inline void bind(choc::javascript::Context& ctx, Store& store, ObjectStore<ofImage>& images, ofxChocFbos::Store& fbos,
                 ObjectStore<ofxChocVideo::Player>& players, ObjectStore<ofxChocVideo::Grabber>& grabbers, ofxChocShaders::Store& shaders,
                 ObjectStore<ofxChocFonts::Font>& fonts) {
    ctx.registerFunction("_ofxChoc_image_getTexture", [&store, &images](choc::javascript::ArgumentList v) -> choc::value::Value {
        auto image = shared(images, v[0]);
        return toJS(store.addView({ "Image", [image] { return &image->getTexture(); } }));
    });
    ctx.registerFunction("_ofxChoc_fbo_getTexture", [&store, &fbos](choc::javascript::ArgumentList v) -> choc::value::Value {
        std::shared_ptr<ofFbo> fbo = shared(fbos, v[0]);
        const int index = fromJS<int>(v[1]);
        return toJS(store.addView({ "Fbo", [fbo, index] { return ofxChocFbos::texture(*fbo, index); } }));
    });
    ctx.registerFunction("_ofxChoc_fbo_getDepthTexture", [&store, &fbos](choc::javascript::ArgumentList v) -> choc::value::Value {
        auto fbo = shared(fbos, v[0]);
        return toJS(store.addView({ "Fbo", [fbo] { return fbo->depthTexture ? &fbo->getDepthTexture() : nullptr; } }));
    });
    ctx.registerFunction("_ofxChoc_font_getTexture", [&store, &fonts](choc::javascript::ArgumentList v) -> choc::value::Value {
        auto font = shared(fonts, v[0]);
        return toJS(store.addView({ "Font", [font] { return font->texture(); } }));
    });
    ctx.registerFunction("_ofxChoc_videoplayer_getTexture", [&store, &players](choc::javascript::ArgumentList v) -> choc::value::Value {
        return toJS(store.addView(videoView<ofxChocVideo::Player>("VideoPlayer", shared(players, v[0]), [](ofVideoPlayer& o) { return o.getPlayer(); })));
    });
    ctx.registerFunction("_ofxChoc_videograbber_getTexture", [&store, &grabbers](choc::javascript::ArgumentList v) -> choc::value::Value {
        return toJS(store.addView(videoView<ofxChocVideo::Grabber>("VideoGrabber", shared(grabbers, v[0]), [](ofVideoGrabber& o) { return o.getGrabber(); })));
    });
    ctx.registerFunction("_ofxChoc_shader_setUniformTexture", [&store, &shaders](choc::javascript::ArgumentList v) -> choc::value::Value {
        auto shader = shared(shaders, v[0]);
        auto* texture = store.get(int(numVal(v[2], -1)));
        if (!texture) throw std::runtime_error("Texture was destroyed");
        requireAllocated(*texture);
        ofxChocShaders::bound(*shader, [&] { shader->setUniformTexture(fromJS<std::string>(v[1]), *texture, fromJS<int>(v[3])); });
        return {};
    });
    ctx.run(R"(
Image.prototype.getTexture = function() { return _ofTexture_wrap(_ofxChoc_image_getTexture(_ofImage_id(this))); };
Font.prototype.getFontTexture = function() { return _ofTexture_wrap(_ofxChoc_font_getTexture(_ofFont_id(this))); };
VideoPlayer.prototype.getTexture = function() { return _ofTexture_wrap(_ofxChoc_videoplayer_getTexture(_ofVideoPlayer_id(this))); };
VideoGrabber.prototype.getTexture = function() { return _ofTexture_wrap(_ofxChoc_videograbber_getTexture(_ofVideoGrabber_id(this))); };
Shader.prototype.setUniformTexture = function(name, source, location) {
    const texture = source instanceof Texture ? source : typeof source?.getTexture === "function" ? source.getTexture() : null;
    if (typeof name !== "string" || !(texture instanceof Texture) || !Number.isInteger(location) || location < 0 || location > 31)
        throw new TypeError("Invalid arguments for Shader.setUniformTexture");
    _ofxChoc_shader_setUniformTexture(_ofShader_id(this), name, _ofTexture_id(texture), location);
    return this;
};
)");
}

} // namespace ofxChocTextures
