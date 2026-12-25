#pragma once
#include "cubeMapAccess.h"
#include "materialStore.h"
#include <stdexcept>

namespace ofxChocCubeMaps {

/// Cube maps created by scripts. They use shaders of their own, which replace the current one.
struct Store : ObjectStore<CubeMap> {
    ofxChocMaterials::Store* materials = nullptr;
    ofxChocShaders::Store* shaders = nullptr;

    template<typename F>
    void create(F f) {
        if (ofxChocLights::Light::inShadowPass()) throw std::runtime_error("Load the CubeMap outside of shadow passes");
        use(f);
    }

    /// Scenes may contain the background, which does not cast shadows.
    template<typename F>
    void draw(F f) {
        if (!ofxChocLights::Light::inShadowPass()) use(f);
    }

private:
    template<typename F>
    void use(F f) {
        if (!materials->active.empty()) throw std::runtime_error("Call Material.end() before using the CubeMap");
        f();
        if (!shaders->active.empty()) shaders->active.back()->begin();
    }
};

/// Reads settings that JavaScript has checked and written as JSON.
inline ofCubeMapSettings settings(const std::string& text) {
    const auto json = ofJson::parse(text);
    ofCubeMapSettings s;
    s.filePath = json.value("filePath", std::string());
    s.cacheDirectory = json.value("cacheDirectory", std::string());
    s.overwriteCache = json.value("overwriteCache", s.overwriteCache);
    s.useCache = json.value("useCache", s.useCache);
    s.flipVertically = json.value("flipVertically", s.flipVertically);
    s.useMaximumPrecision = json.value("useMaximumPrecision", s.useMaximumPrecision);
    s.resolution = json.value("resolution", s.resolution);
    s.irradianceRes = json.value("irradianceRes", s.irradianceRes);
    s.preFilterRes = json.value("preFilterRes", s.preFilterRes);
    return s;
}

} // namespace ofxChocCubeMaps
