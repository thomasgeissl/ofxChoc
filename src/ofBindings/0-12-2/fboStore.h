#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include "textureStore.h"
#include <stdexcept>
#include <vector>

namespace ofxChocFbos {

struct Fbo : ofFbo, std::enable_shared_from_this<Fbo> {
    bool depthTexture = false; // the native setting is private
};

/// FBOs created by scripts, and those that are being drawn to.
struct Store : ObjectStore<Fbo> {
    struct Active { std::shared_ptr<Fbo> fbo; ofFboMode mode; };
    std::vector<Active> active;

    bool isActive(const Fbo& o) const {
        for (auto& a : active) if (a.fbo.get() == &o) return true;
        return false;
    }

    void begin(Fbo& o, ofFboMode mode) {
        if (!o.isAllocated()) throw std::runtime_error("Fbo is not allocated");
        if (isActive(o)) throw std::runtime_error("Fbo.begin() was already called. Call end() first");
        o.begin(mode);
        active.push_back({ o.shared_from_this(), mode });
    }

    void end(Fbo& o) {
        if (active.empty() || active.back().fbo.get() != &o)
            throw std::runtime_error(isActive(o) ? "Call end() of the inner Fbo first" : "Fbo.end() needs begin() first");
        endLast();
    }

    /// Ends drawing that a script left open, for example because of an exception.
    void unwind(size_t depth) {
        if (active.size() <= depth) return;
        ofLogWarning("ofxChoc") << "Fbo.end() was not called";
        while (active.size() > depth) endLast();
    }

    void clear() {
        while (!active.empty()) endLast();
        ObjectStore<Fbo>::clear();
    }

private:
    void endLast() {
        const auto inner = active.back();
        active.pop_back();
        if (active.empty()) return inner.fbo->end();
        // The native end() returns to the window, which turns further drawing in
        // the outer FBO upside down. Begin the outer FBO again, then drop the state
        // of both begin() calls. This keeps the outer one as the render surface.
        active.back().fbo->begin(active.back().mode);
        inner.fbo->unbind();
        inner.fbo->unbind();
        for (int i = 0; i < 2; ++i) {
            ofPopStyle();
            ofPopView();
        }
    }
};

/// Restores the depth of open FBOs when a call into JavaScript returns.
struct Scope {
    Store& store;
    size_t depth;
    explicit Scope(Store& s) : store(s), depth(s.active.size()) {}
    ~Scope() { store.unwind(depth); }
    Scope(const Scope&) = delete;
    Scope& operator=(const Scope&) = delete;
};

inline bool isBound(const ofFbo& o) {
    GLint id = 0;
    glGetIntegerv(GL_FRAMEBUFFER_BINDING, &id);
    return GLuint(id) == o.getId();
}

/// Functions that change the current framebuffer also work outside begin() and end().
template<typename F>
void bound(const Fbo& o, F f) {
    if (!o.isAllocated()) throw std::runtime_error("Fbo is not allocated");
    if (isBound(o)) return f();
    o.bind();
    f();
    o.unbind();
}

/// glClearBuffer is missing before OpenGL 3.
template<typename F>
void clearBuffer(const Fbo& o, F f) {
    if (o.isAllocated() && !ofIsGLProgrammableRenderer()) throw std::runtime_error("Clearing single buffers needs OpenGL 3. Use of.clear()");
    bound(o, f);
}

/// The native getter does not check the index. Resolving a multisampled FBO
/// while it is drawn to unbalances the framebuffer stack.
inline ofTexture* texture(ofFbo& o, int index = -1) {
    if (index < 0) index = o.getDefaultTextureIndex();
    if (!o.isAllocated() || index >= o.getNumTextures()) return nullptr;
    if (o.getId() != o.getIdDrawBuffer() && isBound(o))
        throw std::runtime_error("Call Fbo.end() before using the texture of a multisampled Fbo");
    return &o.getTexture(index);
}

inline ofTexture& requireTexture(ofFbo& o, int index = -1) {
    if (!o.isAllocated()) throw std::runtime_error("Fbo is not allocated");
    if (auto* t = texture(o, index)) return *t;
    throw std::out_of_range("Fbo has no texture " + ofToString(index < 0 ? o.getDefaultTextureIndex() : index));
}

inline std::vector<int> buffers(const Fbo& o, std::vector<int> ids) {
    for (int id : ids)
        if (id < 0 || id >= o.getNumTextures()) throw std::out_of_range("Fbo has no texture " + ofToString(id));
    return ids;
}

inline std::vector<int> integers(const choc::value::Value* v) {
    std::vector<int> result;
    if (v && v->isArray())
        for (uint32_t i = 0; i < v->size(); ++i) result.push_back((*v)[i].getWithDefault<int>(0));
    return result;
}

/// Reads the values in the order that the JavaScript function `flatten` writes them.
inline ofFboSettings settings(choc::javascript::ArgumentList v, size_t i) {
    ofFboSettings s;
    s.width = fromJS<int>(v[i++]);
    s.height = fromJS<int>(v[i++]);
    s.numColorbuffers = fromJS<int>(v[i++]);
    for (int f : integers(v[i++])) s.colorFormats.push_back(f);
    s.useDepth = fromJS<bool>(v[i++]);
    s.useStencil = fromJS<bool>(v[i++]);
    s.depthStencilAsTexture = fromJS<bool>(v[i++]);
    if (const int target = fromJS<int>(v[i++])) s.textureTarget = GLenum(target);
    s.internalformat = fromJS<int>(v[i++]);
    s.depthStencilInternalFormat = fromJS<int>(v[i++]);
    s.wrapModeHorizontal = fromJS<int>(v[i++]);
    s.wrapModeVertical = fromJS<int>(v[i++]);
    s.minFilter = fromJS<int>(v[i++]);
    s.maxFilter = fromJS<int>(v[i++]);
    s.numSamples = fromJS<int>(v[i++]);
    return s;
}

inline ofFboSettings settings(int w, int h, int format = GL_RGBA, int samples = 0) {
    ofFboSettings s;
    s.width = w;
    s.height = h;
    s.internalformat = format;
    s.numSamples = samples;
#ifndef TARGET_OPENGLES
    s.useDepth = s.useStencil = true;
#endif
    return s;
}

inline void allocate(const Store& store, Fbo& o, ofFboSettings s) {
    if (store.isActive(o)) throw std::runtime_error("Call Fbo.end() before allocating it");
    ofxChocTextures::requireSize(size_t(s.width), size_t(s.height));
    const int colors = s.colorFormats.empty() ? s.numColorbuffers : int(s.colorFormats.size());
    const int limit = std::min(ofFbo::maxColorAttachments(), ofFbo::maxDrawBuffers());
    if (colors < 0 || colors > limit) throw std::out_of_range("Fbo supports up to " + ofToString(limit) + " color buffers");
    if (!colors && !s.useDepth && !s.useStencil) throw std::invalid_argument("Fbo needs a color, depth or stencil buffer");
    if (s.textureTarget != GL_TEXTURE_2D)
        for (int wrap : { s.wrapModeHorizontal, s.wrapModeVertical })
            if (wrap == GL_REPEAT || wrap == GL_MIRRORED_REPEAT)
                throw std::invalid_argument("Repetition needs textureTarget of.GL_TEXTURE_2D");
    // OpenGL guarantees stencil buffers only together with depth.
    if (s.useStencil) s.useDepth = true;

    // The native function keeps color formats of an earlier allocation.
    const int index = o.getDefaultTextureIndex();
    static_cast<ofFbo&>(o) = ofFbo();
    o.setDefaultTextureIndex(index);
    o.depthTexture = false;
    o.allocate(s);
    if (!o.isAllocated()) {
        o.clear();
        throw std::runtime_error("The graphics driver does not support this Fbo format");
    }
    o.depthTexture = s.depthStencilAsTexture && s.useDepth;

    // New memory is uninitialized.
    bound(o, [&] {
        GLfloat color[4];
        glGetFloatv(GL_COLOR_CLEAR_VALUE, color);
        glClearColor(0, 0, 0, 0);
        if (colors) o.activateAllDrawBuffers();
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT);
        if (colors) o.setActiveDrawBuffer(0);
        glClearColor(color[0], color[1], color[2], color[3]);
    });
}

inline void clear(const Store& store, Fbo& o) {
    if (store.isActive(o)) throw std::runtime_error("Call Fbo.end() before clearing it");
    o.clear();
    o.depthTexture = false;
}

inline void read(Fbo& o, ofPixels& pixels, int attachment) {
    auto& t = requireTexture(o, attachment);
#ifndef TARGET_OPENGLES
    ofxChocTextures::read(t, pixels);
#else
    if (ofGetImageTypeFromGLType(t.texData.glInternalFormat) == OF_IMAGE_UNDEFINED)
        throw std::runtime_error("Fbo format cannot be read as pixels");
    o.readToPixels(pixels, attachment);
#endif
}

} // namespace ofxChocFbos
