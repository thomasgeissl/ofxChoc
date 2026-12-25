#pragma once
#include "ofMain.h"
#include "ofCubeMap.h"
#include "glState.h"
#include <algorithm>
#include <string>
#include <vector>

namespace ofxChocCubeMaps {

/// Every native cube map changes how PBR materials look, even an empty, disabled or
/// destroyed one, and shaders mix the properties of all cube maps. Here only the cube
/// map that materials use is in the native list.
struct CubeMap : ofCubeMap {
    CubeMap() {
        mGLInternalFormat = GL_RGB; // not initialized by the native class
        all().push_back(this);
        leave();
    }
    ~CubeMap() {
        all().erase(std::remove(all().begin(), all().end(), this), all().end());
        leave();
        select();
    }
    CubeMap(const CubeMap&) = delete; // native copies cannot load
    CubeMap& operator=(const CubeMap&) = delete;

    bool load(const ofCubeMapSettings& settings) {
        bool ok = false;
        create([&] { ok = ofCubeMap::load(settings); });
        select();
        return ok;
    }

    bool load(const of::filesystem::path& path, int resolution, bool flip = true, int irradiance = 32, int preFilter = 128) {
        ofCubeMapSettings settings;
        settings.filePath = path;
        settings.resolution = resolution;
        settings.flipVertically = flip;
        settings.irradianceRes = irradiance;
        settings.preFilterRes = preFilter;
        return load(settings);
    }

    void clear() {
        ofCubeMap::clear();
        select();
    }

    void setEnabled(bool enabled) {
        ofCubeMap::setEnabled(enabled);
        select();
    }

    bool isHdr() { return hasCubeMap() && ofCubeMap::isHdr(); }
    bool isMediumPrecision() { return hasCubeMap() && ofCubeMap::isMediumPrecision(); }

    /// Drawing uses the depth test of the script, but always fills and hides nothing in front.
    void drawCubeMap() { paint([&] { ofCubeMap::drawCubeMap(); }); }
    void drawIrradiance() { paint([&] { ofCubeMap::drawIrradiance(); }); }
    void drawPrefilteredCube(float roughness) { paint([&] { ofCubeMap::drawPrefilteredCube(roughness); }); }

    /// Native materials do not recompile their shaders when these properties change.
    static std::string variant() {
        bool irradiance = false, preFilter = false;
        for (auto& weak : getCubeMapsData()) {
            if (auto map = weak.lock()) {
                irradiance = irradiance || map->bIrradianceAllocated;
                preFilter = preFilter || map->bPreFilteredMapAllocated;
            }
        }
        return getCubeMapsData().empty() ? "" : "OFXCHOC_ENVIRONMENT_" + ofToString(irradiance + 2 * preFilter);
    }

private:
    static std::vector<CubeMap*>& all() {
        static std::vector<CubeMap*> maps;
        return maps;
    }

    /// The first enabled cube map with an image wins. If all are disabled, one stays in
    /// the list, because that turns off the light from the environment.
    static void select() {
        CubeMap* chosen = nullptr;
        for (auto* map : all())
            if (map->hasCubeMap() && (!chosen || (map->isEnabled() && !chosen->isEnabled()))) chosen = map;
        for (auto* map : all()) if (map != chosen) map->leave();
        if (chosen) chosen->_checkSetup();
    }

    void leave() {
        auto& list = getCubeMapsData();
        if (data->index >= 0) list[size_t(data->index)].reset();
        data->index = -1;
        while (!list.empty() && list.back().expired()) list.pop_back();
    }

    template<typename F>
    static void create(F f) {
        const ofxChocGLStateScope state;
        ofPushStyle();
        ofFill();
        for (auto flag : { GL_DEPTH_TEST, GL_CULL_FACE, GL_BLEND }) glDisable(GLenum(flag));
        f();
        ofPopStyle();
    }

    template<typename F>
    static void paint(F f) {
        const ofxChocGLStateScope state;
        ofPushStyle();
        ofFill();
        glDisable(GL_CULL_FACE);
        f();
        ofPopStyle();
    }
};

} // namespace ofxChocCubeMaps
