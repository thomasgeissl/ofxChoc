#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include <algorithm>
#include <functional>
#include <stdexcept>
#include <vector>

namespace ofxChocTextures {

/// Textures created by scripts, and views of textures inside other objects.
///
/// Owners such as ofFbo replace their textures when they are allocated again,
/// so a view looks up its texture on every call instead of keeping a pointer.
struct Store : ObjectStore<ofTexture> {
    struct View {
        std::string owner;
        std::function<ofTexture*()> find;               // null if the owner has no texture yet
        std::function<bool()> external = [] { return false; }; // belongs to the video system
    };
    std::unordered_map<int, View> views;

    int addView(View view) {
        const int id = nextId++;
        views.emplace(id, std::move(view));
        return id;
    }

    ofTexture* get(int id) const {
        auto view = views.find(id);
        if (view == views.end()) return ObjectStore<ofTexture>::get(id);
        if (auto* texture = view->second.find()) return texture;
        throw std::runtime_error(view->second.owner + " has no texture yet");
    }

    bool isAllocated(int id) const {
        auto view = views.find(id);
        auto* texture = view == views.end() ? ObjectStore<ofTexture>::get(id) : view->second.find();
        return texture && texture->isAllocated();
    }

    bool isExternal(int id) const {
        auto view = views.find(id);
        return view != views.end() && view->second.external();
    }

    void remove(int id) {
        views.erase(id);
        ObjectStore<ofTexture>::remove(id);
    }

    void clear() {
        views.clear();
        ObjectStore<ofTexture>::clear();
    }
};

struct Format { int channels; GLenum pixels; };

/// The native lookup returns the wrong format for GL_R16 and logs for unknown ones.
inline Format format(int internal) {
    switch (internal) {
    case GL_RGB:
#ifndef TARGET_OPENGLES
    case GL_RGB8: case GL_RGB16: case GL_RGB16F: case GL_RGB32F:
#endif
        return { 3, GL_RGB };
    case GL_RGBA:
#ifndef TARGET_OPENGLES
    case GL_RGBA8: case GL_RGBA16: case GL_RGBA16F: case GL_RGBA32F:
#endif
        return { 4, GL_RGBA };
    case GL_LUMINANCE:
#ifndef TARGET_OPENGLES
    case GL_LUMINANCE8:
#endif
        return { 1, GL_LUMINANCE };
    case GL_LUMINANCE_ALPHA:
#ifndef TARGET_OPENGLES
    case GL_LUMINANCE8_ALPHA8:
#endif
        return { 2, GL_LUMINANCE_ALPHA };
#ifndef TARGET_OPENGLES
    case GL_R8: case GL_R16: case GL_R16F: case GL_R32F:
        return { 1, GL_RED };
    case GL_RG8: case GL_RG16: case GL_RG16F: case GL_RG32F:
        return { 2, GL_RG };
    case GL_DEPTH_COMPONENT: case GL_DEPTH_COMPONENT16: case GL_DEPTH_COMPONENT24: case GL_DEPTH_COMPONENT32:
    case GL_DEPTH_COMPONENT32F: case GL_DEPTH_STENCIL: case GL_DEPTH24_STENCIL8:
        return { 1, GL_DEPTH_COMPONENT };
#endif
    }
    throw std::runtime_error("Texture format is not supported");
}

inline void requireAllocated(const ofTexture& o) {
    if (!o.isAllocated()) throw std::runtime_error("Texture is not allocated");
}

inline void requireOwned(const Store& store, const choc::value::Value* id) {
    auto view = store.views.find(int(numVal(id, -1)));
    if (view != store.views.end())
        throw std::runtime_error("Texture belongs to " + view->second.owner + ". Change its owner instead");
}

/// Rectangle textures support neither mipmaps nor repetition.
inline void require2D(const ofTexture& o, const std::string& feature) {
    if (o.isAllocated() && o.texData.textureTarget != GL_TEXTURE_2D)
        throw std::runtime_error(feature + " needs a GL_TEXTURE_2D texture. Call of.disableArbTex() before allocating it");
}

inline void requireSize(size_t w, size_t h) {
    if (w == 0 || h == 0 || w > size_t(ofGetMaxTextureSize()) || h > size_t(ofGetMaxTextureSize()))
        throw std::out_of_range("Texture size must be from 1 to " + ofToString(ofGetMaxTextureSize()));
}

inline bool isRectangle(const ofTexture& o) {
#ifndef TARGET_OPENGLES
    return o.texData.textureTarget == GL_TEXTURE_RECTANGLE_ARB;
#else
    return false;
#endif
}

/// The native function leaves new memory uninitialized and mipmaps missing.
inline void allocate(ofTexture& o, int w, int h, int internal, bool rectangle) {
    requireSize(w, h);
    const auto f = format(internal);
    o.allocate(w, h, internal, rectangle, f.pixels, GL_UNSIGNED_BYTE);
    const auto& data = o.texData;
    const int rows = std::min(64, int(data.tex_h));
    const std::vector<uint8_t> zeros(size_t(data.tex_w) * f.channels * rows);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glBindTexture(data.textureTarget, data.textureID);
    for (int y = 0; y < int(data.tex_h); y += rows)
        glTexSubImage2D(data.textureTarget, 0, 0, y, int(data.tex_w), std::min(rows, int(data.tex_h) - y),
                        f.pixels, GL_UNSIGNED_BYTE, zeros.data());
    glBindTexture(data.textureTarget, 0);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
    if (data.textureTarget == GL_TEXTURE_2D && (o.hasMipmap() || data.minFilter > GL_LINEAR)) o.generateMipmap();
}

/// Reallocates for another size. Textures inside other objects keep theirs.
/// Returns true if the texture is new and has lost its gray swizzle.
inline bool prepareLoad(ofTexture& o, bool owned, int w, int h, int internal) {
    requireSize(w, h);
#ifndef TARGET_OPENGLES
    if (o.isAllocated() && format(o.texData.glInternalFormat).pixels == GL_DEPTH_COMPONENT)
        throw std::runtime_error("Depth textures cannot be loaded");
#endif
    if (o.isAllocated() && o.getWidth() == w && o.getHeight() == h) return false;
    if (!owned) throw std::invalid_argument("Data must have the size of the texture, " + ofToString(o.getWidth()) + " x " + ofToString(o.getHeight()));
    if (o.isAllocated()) allocate(o, w, h, o.texData.glInternalFormat, isRectangle(o));
    else allocate(o, w, h, internal, ofGetUsingArbTex());
    return true;
}

inline void load(ofTexture& o, bool owned, const ofPixels& pixels) {
    if (!pixels.isAllocated()) throw std::runtime_error("Pixels are not allocated");
    const bool renewed = prepareLoad(o, owned, int(pixels.getWidth()), int(pixels.getHeight()), ofGetGLInternalFormat(pixels));
    if (renewed && pixels.getNumChannels() <= 2 && ofIsGLProgrammableRenderer()) o.setRGToRGBASwizzles(true);
    o.loadData(pixels);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
}

/// `kind` is the number of bytes per channel: 1 and 2 are integers, 4 is float.
inline void load(ofTexture& o, bool owned, const ofBuffer& data, int w, int h, GLenum pixelFormat, int kind) {
    int channels = 4;
    switch (pixelFormat) {
#ifndef TARGET_OPENGLES
    case GL_RED: channels = 1; break;
    case GL_RG: channels = 2; break;
    case GL_BGR: channels = 3; break;
#endif
    case GL_RGB: channels = 3; break;
    }
    requireSize(w, h);
    if (size_t(data.size()) != size_t(w) * size_t(h) * size_t(channels) * size_t(kind))
        throw std::invalid_argument("Data size does not match the texture size and format");
#ifndef TARGET_OPENGLES
    static const int formats[3][4] = { { GL_R8, GL_RG8, GL_RGB8, GL_RGBA8 }, { GL_R16, GL_RG16, GL_RGB16, GL_RGBA16 },
                                       { GL_R32F, GL_RG32F, GL_RGB32F, GL_RGBA32F } };
    const int internal = formats[kind / 2][channels - 1];
#else
    const int internal = channels == 3 ? GL_RGB : GL_RGBA;
#endif
    prepareLoad(o, owned, w, h, internal);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    o.loadData(static_cast<const void*>(data.getData()), w, h, int(pixelFormat),
               kind == 1 ? GL_UNSIGNED_BYTE : kind == 2 ? GL_UNSIGNED_SHORT : GL_FLOAT);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
}

/// The native function writes the allocated size, even if the texture uses less,
/// and leaves an alignment that breaks captures of the window.
template<typename T>
std::vector<T> read(const ofTexture& o, GLenum type, int& channels) {
    requireAllocated(o);
#ifndef TARGET_OPENGLES
    const auto f = format(o.texData.glInternalFormat);
    channels = f.channels;
    GLint w = 0, h = 0;
    const auto target = o.texData.textureTarget;
    glBindTexture(target, o.texData.textureID);
    glGetTexLevelParameteriv(target, 0, GL_TEXTURE_WIDTH, &w);
    glGetTexLevelParameteriv(target, 0, GL_TEXTURE_HEIGHT, &h);
    std::vector<T> all(size_t(w) * size_t(h) * size_t(channels));
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    if (!all.empty()) glGetTexImage(target, 0, f.pixels, type, all.data());
    glPixelStorei(GL_PACK_ALIGNMENT, 4);
    glBindTexture(target, 0);

    const size_t width = size_t(o.getWidth()), height = size_t(o.getHeight());
    if (size_t(w) == width && size_t(h) == height) return all;
    if (size_t(w) < width || size_t(h) < height) throw std::runtime_error("Texture cannot be read");
    std::vector<T> result(width * height * size_t(channels));
    for (size_t y = 0; y < height; ++y)
        std::copy_n(all.begin() + ptrdiff_t(y * size_t(w) * size_t(channels)), width * size_t(channels),
                    result.begin() + ptrdiff_t(y * width * size_t(channels)));
    return result;
#else
    throw std::runtime_error("OpenGL ES cannot read textures. Draw it to an of.Fbo instead");
#endif
}

inline void read(const ofTexture& o, ofPixels& pixels) {
    int channels = 0;
    const auto data = read<uint8_t>(o, GL_UNSIGNED_BYTE, channels);
    static const ofPixelFormat formats[] = { OF_PIXELS_GRAY, OF_PIXELS_GRAY_ALPHA, OF_PIXELS_RGB, OF_PIXELS_RGBA };
    pixels.setFromPixels(data.data(), size_t(o.getWidth()), size_t(o.getHeight()), formats[channels - 1]);
}

inline std::shared_ptr<ofBuffer> readFloats(const ofTexture& o) {
    int channels = 0;
    const auto data = read<float>(o, GL_FLOAT, channels);
    return std::make_shared<ofBuffer>(reinterpret_cast<const char*>(data.data()), data.size() * sizeof(float));
}

/// The native mask shares its texture by OpenGL name, which the video system reuses.
inline ofTexture& mask(const Store& store, const choc::value::Value* id, const ofTexture& target) {
    const int index = int(numVal(id, -1));
    auto* texture = store.get(index);
    if (!texture) throw std::runtime_error("Texture was destroyed");
    requireAllocated(*texture);
    if (store.isExternal(index)) throw std::invalid_argument("Draw the video to an of.Fbo to use it as a mask");
    if (texture->texData.textureTarget != target.texData.textureTarget)
        throw std::invalid_argument("The mask needs the same texture target");
    return *texture;
}

} // namespace ofxChocTextures
