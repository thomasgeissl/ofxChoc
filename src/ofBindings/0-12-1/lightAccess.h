#pragma once
#include "ofMain.h"
#include "helpers.h"
#include <algorithm>
#include <vector>

namespace ofxChocLights {

/// Colors of lights and materials keep fractions, and values above 255 for bright lights.
inline ofFloatColor color(const choc::value::Value* r, const choc::value::Value* g, const choc::value::Value* b, const choc::value::Value* a) {
    return ofFloatColor(float(numVal(r) / 255), float(numVal(g) / 255), float(numVal(b) / 255), float(numVal(a) / 255));
}

inline choc::value::Value value(const ofFloatColor& c) {
    const auto scaled = [](float x) { return std::round(double(x) * 255e3) / 1e3; };
    return choc::value::createObject("", "r", scaled(c.r), "g", scaled(c.g), "b", scaled(c.b), "a", scaled(c.a));
}

struct Light : ofLight {
    Light() { all().push_back(this); }
    ~Light() override { all().erase(std::remove(all().begin(), all().end(), this), all().end()); }
    Light(const Light&) = delete; // native copies share one light
    Light& operator=(const Light&) = delete;

    static std::vector<Light*>& all() {
        static std::vector<Light*> lights;
        return lights;
    }

    /// Lights learn about changes of their direct parent only, and not when it is set.
    static void refreshAll() {
        for (auto* light : all()) if (light->getParent()) light->refresh();
    }

    void refresh() {
        setPosition(getPosition());
        setOrientation(getOrientationQuat());
        resetCutOff();
    }

    void setup() { ofLight::setup(); refresh(); }
    void enable() { ofLight::enable(); refresh(); }
    void setPointLight() { ofLight::setPointLight(); resetCutOff(); }
    void setDirectional() { ofLight::setDirectional(); resetCutOff(); }
    void setAreaLight(float w, float h) {
        width = w;
        height = h;
        ofLight::setAreaLight(w, h);
        refresh();
    }

    /// Until the light is a spotlight, these only store the value.
    void setSpotlightCutOff(float degrees) { ofLight::setSpotlightCutOff(degrees); resetCutOff(); }

    std::shared_ptr<Light> clone() {
        auto copy = std::make_shared<Light>();
        copy->setPositionOrientationScale(getPosition(), getOrientationQuat(), getScale());
        copy->setAmbientColor(getAmbientColor());
        copy->setDiffuseColor(getDiffuseColor());
        copy->setSpecularColor(getSpecularColor());
        copy->setAttenuation(getAttenuationConstant(), getAttenuationLinear(), getAttenuationQuadratic());
        if (getIsSpotlight()) copy->setSpotlight(getSpotlightCutOff(), getSpotConcentration());
        else if (getIsDirectional()) copy->setDirectional();
        else if (getIsAreaLight()) copy->setAreaLight(width, height);
        if (getIsEnabled()) copy->enable();
        return copy;
    }

    float width = 1, height = 1;

private:
    std::shared_ptr<Data> native() const {
        return getLightID() < 0 ? nullptr : ofLightsData()[size_t(getLightID())].lock();
    }

    void onPositionChanged() override {
        auto data = native();
        if (!data || getIsDirectional()) return;
        data->position = glm::vec4(getGlobalPosition(), 1);
        if (auto r = data->rendererP.lock()) r->setLightPosition(data->glIndex, data->position);
    }

    /// The native direction has a length of 0.7, which keeps spotlights below 45 degrees
    /// from reaching PBR materials. Directional lights of the fixed renderer are reversed.
    void onOrientationChanged() override {
        auto data = native();
        if (!data) return;
        data->direction = glm::normalize(getGlobalOrientation() * glm::vec3(0, 0, -1));
        data->up = getUpDir();
        data->right = getXAxis();
        auto r = data->rendererP.lock();
        if (getIsDirectional()) {
            data->position = glm::vec4(ofIsGLProgrammableRenderer() ? data->direction : -data->direction, 0);
            if (r) r->setLightPosition(data->glIndex, data->position);
        } else if (r && !getIsPointLight()) {
            r->setLightSpotDirection(data->glIndex, glm::vec4(data->direction, 0));
        }
    }

    /// The fixed renderer treats every light with an angle as a spotlight.
    void resetCutOff() {
        if (getLightID() >= 0 && !getIsSpotlight() && !ofIsGLProgrammableRenderer())
            ofGetGLRenderer()->setLightSpotlightCutOff(getLightID(), 180);
    }
};

} // namespace ofxChocLights
