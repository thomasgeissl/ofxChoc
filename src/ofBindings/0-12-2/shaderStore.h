#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include <cstring>
#include <stdexcept>
#include <vector>

namespace ofxChocShaders {

struct Shader : ofShader, std::enable_shared_from_this<Shader> {};

inline void requireLoaded(const Shader& o) {
    if (!o.isLoaded()) throw std::runtime_error("Shader is not loaded");
}

/// Shaders created by scripts, and those that are being used for drawing.
/// The renderer keeps a pointer to its current shader, so open shaders stay alive.
struct Store : ObjectStore<Shader> {
    std::vector<std::shared_ptr<Shader>> active;

    bool isActive(const Shader& o) const {
        for (auto& a : active) if (a.get() == &o) return true;
        return false;
    }

    void begin(Shader& o) {
        requireLoaded(o);
        o.begin();
        active.push_back(o.shared_from_this());
    }

    void end(Shader& o) {
        if (active.empty() || active.back().get() != &o)
            throw std::runtime_error(isActive(o) ? "Call end() of the inner Shader first" : "Shader.end() needs begin() first");
        endLast();
    }

    /// Ends shaders that a script left open, for example because of an exception.
    void unwind(size_t depth) {
        if (active.size() <= depth) return;
        ofLogWarning("ofxChoc") << "Shader.end() was not called";
        while (active.size() > depth) endLast();
    }

    void clear() {
        while (!active.empty()) endLast();
        ObjectStore<Shader>::clear();
    }

private:
    void endLast() {
        const auto inner = active.back();
        active.pop_back();
        inner->end();
        // The native end() returns to the default shader, not to the outer one.
        if (!active.empty()) active.back()->begin();
    }
};

/// Restores the depth of open shaders when a call into JavaScript returns.
struct Scope {
    Store& store;
    size_t depth;
    explicit Scope(Store& s) : store(s), depth(s.active.size()) {}
    ~Scope() { store.unwind(depth); }
    Scope(const Scope&) = delete;
    Scope& operator=(const Scope&) = delete;
};

/// OpenGL sets uniforms of the program in use, which outside begin() and end()
/// belongs to another shader.
template<typename F>
void bound(const Shader& o, F f) {
    requireLoaded(o);
    GLint current = 0;
    glGetIntegerv(GL_CURRENT_PROGRAM, &current);
    const bool other = GLuint(current) != o.getProgram();
    if (other) glUseProgram(o.getProgram());
    f();
    if (other) glUseProgram(GLuint(current));
}

template<typename T>
std::vector<T> numbers(const choc::value::Value* v) {
    std::vector<T> result;
    if (v && v->isArray()) {
        result.reserve(v->size());
        for (uint32_t i = 0; i < v->size(); ++i) result.push_back(T((*v)[i].getWithDefault<double>(0)));
    }
    return result;
}

template<typename Matrix>
std::vector<Matrix> matrices(const choc::value::Value* v) {
    const auto values = numbers<float>(v);
    std::vector<Matrix> result(values.size() * sizeof(float) / sizeof(Matrix));
    if (!result.empty()) std::memcpy(&result[0][0][0], values.data(), result.size() * sizeof(Matrix));
    return result;
}

/// Unlike the native functions, this reports failed compiling and linking.
inline bool load(const Store& store, Shader& o, const ofShaderSettings& settings) {
    if (store.isActive(o)) throw std::runtime_error("Call Shader.end() before loading it");
    o.unload();
    for (auto& file : settings.shaderFiles) {
        const auto path = ofToDataPathFS(file.second, true);
        std::error_code error;
        if (!of::filesystem::is_regular_file(path, error) || !of::filesystem::file_size(path, error)) {
            ofLogError("ofShader") << "Missing or empty shader file " << path;
            return false;
        }
    }
    ofShader shader;
    if (!shader.setup(settings)) {
        shader.linkProgram(); // an ofShader that was never linked does not release its OpenGL objects
        return false;
    }
    GLint linked = GL_FALSE;
    glGetProgramiv(shader.getProgram(), GL_LINK_STATUS, &linked);
    if (linked != GL_TRUE) return false;
    static_cast<ofShader&>(o) = std::move(shader);
    return true;
}

inline bool load(const Store& store, Shader& o, const std::string& vert, const std::string& frag, const std::string& geom = "") {
    ofShaderSettings settings;
    if (!vert.empty()) settings.shaderFiles[GL_VERTEX_SHADER] = vert;
    if (!frag.empty()) settings.shaderFiles[GL_FRAGMENT_SHADER] = frag;
    if (!geom.empty()) settings.shaderFiles[0x8DD9] = geom; // GL_GEOMETRY_SHADER, not defined for OpenGL ES 2
    return load(store, o, settings);
}

/// Reads settings that JavaScript has checked and written as JSON.
inline ofShaderSettings settings(const std::string& text) {
    const auto json = ofJson::parse(text);
    const auto entries = [&](const char* key) { return json.value(key, ofJson::object()); };
    ofShaderSettings s;
    for (auto& e : entries("shaderFiles").items()) s.shaderFiles[GLuint(ofToInt(e.key()))] = e.value().get<std::string>();
    for (auto& e : entries("shaderSources").items()) s.shaderSources[GLuint(ofToInt(e.key()))] = e.value().get<std::string>();
    for (auto& e : entries("intDefines").items()) s.intDefines[e.key()] = e.value().get<int>();
    for (auto& e : entries("floatDefines").items()) s.floatDefines[e.key()] = e.value().get<float>();
    s.sourceDirectoryPath = json.value("sourceDirectoryPath", std::string());
    s.bindDefaults = json.value("bindDefaults", true);
    return s;
}

inline void unload(const Store& store, Shader& o) {
    if (store.isActive(o)) throw std::runtime_error("Call Shader.end() before unloading it");
    o.unload();
}

} // namespace ofxChocShaders
