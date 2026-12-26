#pragma once
#include "ofMain.h"

/// Restores OpenGL state that native functions change or reset to fixed values.
/// Create it before calling them.
struct ofxChocGLState {
    ofxChocGLState() {
        glGetIntegerv(GL_FRAMEBUFFER_BINDING, &framebuffer);
        glGetIntegerv(GL_DEPTH_FUNC, &depthFunc);
        glGetIntegerv(GL_FRONT_FACE, &frontFace);
        glGetIntegerv(GL_CULL_FACE_MODE, &cullFace);
        glGetBooleanv(GL_DEPTH_WRITEMASK, &depthMask);
        depthTest = glIsEnabled(GL_DEPTH_TEST);
        cull = glIsEnabled(GL_CULL_FACE);
        blend = glIsEnabled(GL_BLEND);
    }

    void restore() const {
        glBindFramebuffer(GL_FRAMEBUFFER, GLuint(framebuffer));
        glDepthFunc(GLenum(depthFunc));
        glFrontFace(GLenum(frontFace));
        glCullFace(GLenum(cullFace));
        glDepthMask(depthMask);
        set(GL_DEPTH_TEST, depthTest);
        set(GL_CULL_FACE, cull);
        set(GL_BLEND, blend);
    }

    static void set(GLenum flag, bool on) { on ? glEnable(flag) : glDisable(flag); }

private:
    GLint framebuffer = 0, depthFunc = GL_LESS, frontFace = GL_CCW, cullFace = GL_BACK;
    GLboolean depthMask = GL_TRUE;
    bool depthTest = false, cull = false, blend = false;
};

/// The same for one block of code.
struct ofxChocGLStateScope {
    const ofxChocGLState state;
    ofxChocGLStateScope() = default;
    ~ofxChocGLStateScope() { state.restore(); }
    ofxChocGLStateScope(const ofxChocGLStateScope&) = delete;
    ofxChocGLStateScope& operator=(const ofxChocGLStateScope&) = delete;
};
