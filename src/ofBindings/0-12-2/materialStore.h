#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "lightAccess.h"
#include "cubeMapAccess.h"
#include "registry.h"
#include "shaderStore.h"
#include "textureStore.h"
#include <map>
#include <set>
#include <stdexcept>
#include <vector>

namespace ofxChocMaterials {

using Source = ofxChocTextures::Store::View;

/// The native class keeps OpenGL names of textures. They become invalid when a
/// texture is destroyed, and change for videos and reallocated FBOs. This class
/// keeps the sources and looks up their textures in begin().
struct Material : ofMaterial {
    Material() = default;
    Material(const Material& other) : ofMaterial(other), textures(other.textures), defines(other.defines), uniforms(other.uniforms),
        environment(other.environment), depthSource(other.depthSource), depthKey(other.depthKey), depthId(other.depthId) { mBound = false; }
    Material& operator=(const Material&) = delete;

    void begin() {
        updateTextures(false);
        ofxChocLights::Light::refreshAll();
        updateEnvironment();
        updateDepthShader();
        ofMaterial::begin();
    }

    /// The native class is always a PBR material after setup(), and loses track of its shader variant.
    void setup(const ofMaterialSettings& settings) {
        for (auto& t : textures) t.second.id = 0;
        clearTextures();
        for (auto& d : defines) removeDefine(d.first, d.second);
        for (auto& u : uniforms) ofMaterial::removeShaderDefine(u);
        removeShaderDefine("HAS_CLEAR_COAT");
        ofMaterial::removeShaderDefine(environment);
        environment.clear();
        if (!depthKey.empty()) setPBR(true);
        clearDepthShader(); // the native class crashes in the next shadow pass otherwise
        ofMaterial::setup(settings);
        setPBR(settings.isPbr);
        for (auto& u : uniforms) ofMaterial::addShaderDefine(u, "1");
        for (auto& d : defines) applyDefine(d.first, d.second);
        updateTextures(true);
    }

    void setTexture(ofMaterialTextureType type, Source source) {
        if (isPBRTexture(type)) setPBR(true);
        if (type == OF_MATERIAL_TEXTURE_CLEARCOAT || type == OF_MATERIAL_TEXTURE_CLEARCOAT_ROUGHNESS
            || type == OF_MATERIAL_TEXTURE_CLEARCOAT_INTENSITY_ROUGHNESS) setClearCoatEnabled(true);
        set(getUniformName(type), { type, std::move(source) });
    }

    void setCustomUniformTexture(const std::string& name, Source source) {
        for (int i = OF_MATERIAL_TEXTURE_DIFFUSE; i < OF_MATERIAL_TEXTURE_TYPE_TOTAL; ++i)
            if (name == getUniformName(ofMaterialTextureType(i))) throw std::invalid_argument("Use setTexture() for " + name);
        set(name, { OF_MATERIAL_TEXTURE_NONE, std::move(source) });
    }

    bool removeCustomUniformTexture(const std::string& name) {
        clearTextures(); // also those that the native class has merged
        const bool found = textures.erase(name) > 0;
        updateTextures(true);
        return found;
    }

    void removeTexture(ofMaterialTextureType type) { removeCustomUniformTexture(getUniformName(type)); }

    bool hasTexture(ofMaterialTextureType type) const { return textures.count(getUniformName(type)) > 0; }

    bool hasLoadedTexture(ofMaterialTextureType type) const {
        auto t = textures.find(getUniformName(type));
        return t != textures.end() && t->second.loaded;
    }

    /// Always loads GL_TEXTURE_2D textures, the only ones that materials support.
    bool loadTexture(ofMaterialTextureType type, const std::string& path, bool mirrorY = false) {
        const bool rectangle = ofGetUsingArbTex();
        ofDisableArbTex();
        auto texture = std::make_shared<ofTexture>();
        const bool ok = ofLoadImage(*texture, path, mirrorY);
        if (rectangle) ofEnableArbTex();
        if (!ok) {
            ofLogError("ofMaterial") << "Cannot load texture " << path;
            return false;
        }
        setTexture(type, { "Material", [texture] { return texture.get(); } });
        textures[getUniformName(type)].loaded = true;
        return true;
    }

    /// The native class only compares the keys, and does not notice other changes.
    void setDepthShaderMain(const std::string& source, const std::string& key) {
        if (key.empty()) return clearDepthShader();
        if (!isPBR()) return ofMaterial::setDepthShaderMain(source, key); // logs a warning
        depthSource = source;
        depthKey = key;
        updateDepthShader();
    }

    Source getLoadedTexture(ofMaterialTextureType type) const { return textures.at(getUniformName(type)).source; }

    /// Native shader variants differ by the names of definitions, but not by their values.
    void addShaderDefine(const std::string& name, const std::string& value = "") {
        removeShaderDefine(name);
        defines[name] = value;
        applyDefine(name, value);
    }

    bool removeShaderDefine(const std::string& name) {
        auto d = defines.find(name);
        if (d == defines.end()) return ofMaterial::removeShaderDefine(name);
        removeDefine(d->first, d->second);
        defines.erase(d);
        return true;
    }

    /// The native class does not recompile its shader for a new uniform.
    void declare(const std::string& type, const std::string& name) {
        const auto define = "OFXCHOC_" + type + "_" + name;
        if (uniforms.insert(define).second) ofMaterial::addShaderDefine(define, "1");
    }

private:
    friend struct Store;

    struct Texture {
        ofMaterialTextureType type = OF_MATERIAL_TEXTURE_NONE;
        Source source;
        bool loaded = false;
        GLuint id = 0;
    };
    std::map<std::string, Texture> textures; // by the name of the uniform
    std::map<std::string, std::string> defines;
    std::set<std::string> uniforms;
    std::string environment;
    std::string depthSource, depthKey, depthId;

    void updateEnvironment() {
        const auto variant = isPBR() ? ofxChocCubeMaps::CubeMap::variant() : "";
        if (variant == environment) return;
        ofMaterial::removeShaderDefine(environment);
        environment = variant;
        ofMaterial::addShaderDefine(environment, "1");
    }

    void updateDepthShader() {
        if (depthKey.empty() || !isPBR()) return;
        const auto id = depthKey + "_" + ofToString(std::hash<std::string>()(depthSource + getDefinesString()));
        if (id == depthId) return;
        depthId = id;
        ofMaterial::setDepthShaderMain(depthSource, id);
    }

    void clearDepthShader() {
        if (depthKey.empty()) return;
        const bool pbr = isPBR();
        setPBR(true); // required by the native function
        ofMaterial::setDepthShaderMain("", "");
        setPBR(pbr);
        depthKey = depthId = depthSource = "";
    }

    static std::string marker(const std::string& name, const std::string& value) {
        return "OFXCHOC_" + name + "_" + ofToString(std::hash<std::string>()(value));
    }
    void applyDefine(const std::string& name, const std::string& value) {
        ofMaterial::addShaderDefine(name, value);
        ofMaterial::addShaderDefine(marker(name, value), "1");
    }
    void removeDefine(const std::string& name, const std::string& value) {
        ofMaterial::removeShaderDefine(name);
        ofMaterial::removeShaderDefine(marker(name, value));
    }

    static ofTexture* find(const Texture& t) {
        auto* texture = t.source.find();
        if (!texture || !texture->isAllocated()) return nullptr;
        ofxChocTextures::require2D(*texture, "Material");
        return texture;
    }

    void set(const std::string& name, Texture texture) {
        find(texture); // checks the format before anything changes
        textures[name] = std::move(texture);
        updateTextures(true);
    }

    void clearTextures() {
        for (int i = OF_MATERIAL_TEXTURE_DIFFUSE; i < OF_MATERIAL_TEXTURE_TYPE_TOTAL; ++i)
            ofMaterial::removeCustomUniformTexture(ofMaterialTextureType(i));
        for (auto& t : textures) ofMaterial::removeCustomUniformTexture(t.first);
    }

    void updateTextures(bool changed) {
        std::vector<ofTexture*> found;
        for (auto& t : textures) {
            auto* texture = find(t.second);
            const GLuint id = texture ? texture->texData.textureID : 0;
            changed = changed || id != t.second.id;
            t.second.id = id;
            found.push_back(texture);
        }
        if (!changed) return;
        const bool pbr = isPBR(), coat = isClearCoatEnabled();
        clearTextures();
        size_t i = 0;
        for (auto& t : textures) {
            auto* texture = found[i++];
            if (!texture) continue;
            if (t.second.type == OF_MATERIAL_TEXTURE_NONE) ofMaterial::setCustomUniformTexture(t.first, *texture);
            else ofMaterial::setTexture(t.second.type, *texture);
        }
        if (coat != isClearCoatEnabled()) setClearCoatEnabled(coat);
        if (pbr != isPBR()) setPBR(pbr);
    }
};

/// Materials created by scripts, and those that are being used for drawing.
/// The renderer keeps a pointer to its current material, so open materials stay alive.
struct Store : ObjectStore<Material> {
    ofxChocTextures::Store* textures = nullptr;
    ofxChocShaders::Store* shaders = nullptr;

    struct Active { std::shared_ptr<Material> material; size_t shaders; };
    std::vector<Active> active;

    void begin(int id) {
        auto material = items.at(id);
        material->begin();
        active.push_back({ std::move(material), shaders->active.size() });
    }

    void end(const Material& o) {
        if (active.empty() || active.back().material.get() != &o) {
            for (auto& a : active)
                if (a.material.get() == &o) throw std::runtime_error("Call end() of the inner Material first");
            throw std::runtime_error("Material.end() needs begin() first");
        }
        endLast();
    }

    /// Native changes to a material in use are ignored, or reach the wrong shader
    /// if another one is active. This starts the material again instead.
    template<typename F>
    void change(Material& o, F f) {
        o.mBound = false;
        f();
        if (!active.empty() && active.back().material.get() == &o && active.back().shaders == shaders->active.size()) o.begin();
    }

    /// Keeps the object that contains the texture.
    Source source(const choc::value::Value* value) const {
        const int id = int(numVal(value, -1));
        auto view = textures->views.find(id);
        if (view != textures->views.end()) return view->second;
        auto item = textures->items.find(id);
        if (item == textures->items.end()) throw std::runtime_error("Texture was destroyed");
        return { "Material", [texture = item->second] { return texture.get(); } };
    }

    std::shared_ptr<ofShader> shader(const choc::value::Value* value) const {
        auto item = shaders->items.find(int(numVal(value, -1)));
        if (item == shaders->items.end()) throw std::runtime_error("Shader was destroyed");
        ofxChocShaders::requireLoaded(*item->second);
        return item->second;
    }

    /// Ends materials that a script left open, for example because of an exception.
    void unwind(size_t depth) {
        if (active.size() <= depth) return;
        ofLogWarning("ofxChoc") << "Material.end() was not called";
        while (active.size() > depth) endLast();
    }

    void clear() {
        while (!active.empty()) endLast();
        ObjectStore<Material>::clear();
    }

private:
    void endLast() {
        const auto inner = active.back().material;
        active.pop_back();
        inner->end();
        // The native end() returns to the default shader, not to the outer material or shader.
        if (!active.empty() && active.back().shaders == shaders->active.size()) active.back().material->begin();
        else if (!shaders->active.empty()) shaders->active.back()->begin();
    }
};

/// Restores the depth of open materials when a call into JavaScript returns.
struct Scope {
    Store& store;
    size_t depth;
    explicit Scope(Store& s) : store(s), depth(s.active.size()) {}
    ~Scope() { store.unwind(depth); }
    Scope(const Scope&) = delete;
    Scope& operator=(const Scope&) = delete;
};

/// Calls f(name, member) for every setting that scripts can use.
template<typename Settings, typename F>
void eachSetting(Settings& s, F f) {
    f("diffuse", s.diffuse); f("ambient", s.ambient); f("specular", s.specular); f("emissive", s.emissive);
    f("shininess", s.shininess); f("isPbr", s.isPbr); f("metallic", s.metallic); f("roughness", s.roughness);
    f("reflectance", s.reflectance); f("clearCoatEnabled", s.clearCoatEnabled); f("clearCoatStrength", s.clearCoatStrength);
    f("clearCoatRoughness", s.clearCoatRoughness); f("displacementStrength", s.displacementStrength);
    f("displacementNormalsStrength", s.displacementNormalsStrength); f("normalGeomToNormalMapMix", s.normalGeomToNormalMapMix);
    f("texCoordScale", s.texCoordScale); f("postFragment", s.postFragment);
}

/// Reads settings that JavaScript has checked and written as JSON.
struct Reader {
    const ofJson& json;
    void operator()(const char* key, ofFloatColor& c) const {
        if (!json.contains(key)) return;
        auto& j = json[key];
        c = ofFloatColor(j["r"].get<float>() / 255, j["g"].get<float>() / 255, j["b"].get<float>() / 255, j.value("a", 255.f) / 255);
    }
    void operator()(const char* key, glm::vec2& p) const {
        if (json.contains(key)) p = { json[key]["x"].get<float>(), json[key]["y"].get<float>() };
    }
    template<typename T> void operator()(const char* key, T& v) const {
        if (json.contains(key)) v = json[key].get<T>();
    }
};

inline ofMaterialSettings settings(const std::string& text) {
    const auto json = ofJson::parse(text);
    ofMaterialSettings s;
    for (auto* key : { "metallic", "roughness", "reflectance", "clearCoatEnabled", "clearCoatStrength", "clearCoatRoughness",
                       "displacementStrength", "displacementNormalsStrength" })
        if (json.contains(key)) s.isPbr = true;
    eachSetting(s, Reader { json });
    return s;
}

struct Writer {
    choc::value::Value& object;
    void operator()(const char* key, const ofFloatColor& c) const { object.addMember(key, ofxChocLights::value(c)); }
    void operator()(const char* key, const glm::vec2& p) const { object.addMember(key, choc::value::createObject("", "x", p.x, "y", p.y)); }
    void operator()(const char* key, float v) const { object.addMember(key, std::round(double(v) * 1e6) / 1e6); }
    void operator()(const char* key, bool v) const { object.addMember(key, v); }
    void operator()(const char* key, const std::string& v) const { object.addMember(key, v); }
};

inline choc::value::Value settings(const Material& o) {
    auto object = choc::value::createObject("");
    const auto s = o.getSettings();
    eachSetting(s, Writer { object });
    return object;
}

} // namespace ofxChocMaterials
