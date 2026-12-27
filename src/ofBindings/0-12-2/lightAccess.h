#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "glState.h"
#include <algorithm>
#include <optional>
#include <stdexcept>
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
    /// The shader combines light i with shadow i. Native shadows get their number here,
    /// but lights only in enable(), so the order may differ. This takes both at once.
    Light() {
        all().push_back(this);
        if (!ofIsGLProgrammableRenderer()) return;
        ofLight::setup();
        ofLight::disable();
    }
    ~Light() override {
        if (pass().light == this) endPass();
        all().erase(std::remove(all().begin(), all().end(), this), all().end());
    }
    Light(const Light&) = delete; // native copies share one light
    Light& operator=(const Light&) = delete;

    static std::vector<Light*>& all() {
        static std::vector<Light*> lights;
        return lights;
    }

    /// Lights learn about changes of their direct parent only, and not when it is set.
    static void refreshAll() {
        for (auto* light : all()) if (light->getParent()) light->refresh();
        // Shaders have a loop over all lights, and use a default light if there is none.
        auto& lights = ofLightsData();
        while (ofIsGLProgrammableRenderer() && !lights.empty() && lights.back().expired()) lights.pop_back();
    }

    void refresh() {
        setPosition(getPosition());
        setOrientation(getOrientationQuat());
        resetCutOff();
    }

    void setup() { if (!started) enable(); }
    void enable() { started = true; ofLight::enable(); refresh(); }
    int getLightID() const { return started ? ofLight::getLightID() : -1; }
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
        auto& to = copy->getShadow();
        to.setNearClip(shadow.getNearClip());
        to.setFarClip(shadow.getFarClip());
        to.setSingleOmniPass(shadow.isSingleOmniPass());
        to.setCullingEnabled(shadow.isCullingEnabled());
        to.setFrontFaceWindingOrder(shadow.getFrontFaceWindingOrder());
        to.setStrength(shadow.getStrength());
        to.setBias(shadow.getBias());
        to.setNormalBias(shadow.getNormalBias());
        to.setSampleRadius(shadow.getSampleRadius());
        for (int i = 0; i < OF_SHADOW_TYPE_TOTAL; ++i)
            if (ofShadow::getShadowTypeAsString(ofShadowType(i)) == shadow.getShadowTypeAsString()) to.setShadowType(ofShadowType(i));
        if (shadowBounds.x > 0) copy->setShadowBounds(shadowBounds.x, shadowBounds.y);
        const ofxChocGLStateScope state;
        if (shadow.getIsEnabled()) to.setEnabled(true);
        return copy;
    }

    void setShadowBounds(float w, float h) {
        shadowBounds = { w, h };
        shadow.setDirectionalBounds(w, h);
    }

    // ── Shadow passes ──
    // One pass can be open. It is not nested like materials.

    static bool inShadowPass() { return pass().light != nullptr; }

    bool beginShadowDepthPass() {
        if (shouldRenderShadowDepthPass() && getNumShadowDepthPasses() > 1)
            throw std::invalid_argument("This Light needs several shadow passes, use renderShadow()");
        return beginShadowDepthPass(0);
    }

    bool beginShadowDepthPass(int index) {
        if (!shouldRenderShadowDepthPass()) return false;
        if (index >= getNumShadowDepthPasses()) throw std::invalid_argument("This Light has fewer shadow passes");
        if (inShadowPass()) throw std::runtime_error("Call endShadowDepthPass() before the next shadow pass");
        ofShadow::getPointTexId(); // assigns the layers of the depth maps, natively not before the first material
        pass().state.emplace();
        pass().light = this;
        // The native view matrix is invalid for lights that point straight up or down.
        const auto forward = getGlobalOrientation() * glm::vec3(0, 0, -1);
        if (glm::length(glm::vec2(forward.x, forward.z)) < 5e-4f) {
            const auto old = getOrientationQuat();
            setGlobalOrientation(glm::angleAxis(1e-3f, glm::vec3(1, 0, 0)) * getGlobalOrientation());
            ofLight::beginShadowDepthPass(GLenum(index));
            setOrientation(old);
        } else {
            ofLight::beginShadowDepthPass(GLenum(index));
        }
        glEnable(GL_DEPTH_TEST); // the depth map stays empty without it
        return true;
    }

    bool endShadowDepthPass() { return endShadowDepthPass(0); }

    bool endShadowDepthPass(int) {
        if (pass().light != this) {
            if (!shouldRenderShadowDepthPass()) return false;
            throw std::runtime_error("endShadowDepthPass() needs beginShadowDepthPass() first");
        }
        endPass();
        return true;
    }

    /// Ends a pass that a script left open, for example because of an exception.
    static void unwind(const Light* before) {
        if (!inShadowPass() || pass().light == before) return;
        ofLogWarning("ofxChoc") << "Light.endShadowDepthPass() was not called";
        endPass();
    }
    static const Light* current() { return pass().light; }

    float width = 1, height = 1;

private:
    struct Pass {
        Light* light = nullptr;
        std::optional<ofxChocGLState> state;
    };
    static Pass& pass() {
        static Pass open;
        return open;
    }

    static void endPass() {
        auto& open = pass();
        // The native function does nothing if the script has turned the shadow off.
        auto& shadow = open.light->shadow;
        const bool enabled = shadow.getIsEnabled();
        if (!enabled) shadow.setEnabled(true);
        ofLight& light = *open.light;
        const bool lit = light.getIsEnabled();
        if (!lit) light.enable();
        light.endShadowDepthPass(0);
        if (!lit) light.disable();
        if (!enabled) shadow.setEnabled(false);
        open.light = nullptr;
        open.state->restore();
        open.state.reset();
    }

    bool started = false;
    glm::vec2 shadowBounds { -1, -1 };

    std::shared_ptr<Data> native() const {
        const int id = ofLight::getLightID();
        return id < 0 || size_t(id) >= ofLightsData().size() ? nullptr : ofLightsData()[size_t(id)].lock();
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

/// Ends open shadow passes when a call into JavaScript returns.
struct Scope {
    const Light* before = Light::current();
    Scope() = default;
    ~Scope() { Light::unwind(before); }
    Scope(const Scope&) = delete;
    Scope& operator=(const Scope&) = delete;
};

} // namespace ofxChocLights
