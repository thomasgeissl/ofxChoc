#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "registry.h"
#include <algorithm>
#include <stdexcept>
#include <vector>

namespace ofxChocNodes {

/// Nodes and cameras created by scripts, and the ids of cameras that are being used for drawing.
struct Store : ObjectStore<ofNode> {
    std::vector<int> active;

    void begin(ofCamera& o, int id, const ofRectangle& viewport) {
        o.begin(viewport);
        active.push_back(id);
    }

    void end(int id) {
        if (active.empty() || active.back() != id)
            throw std::runtime_error(std::find(active.begin(), active.end(), id) != active.end()
                ? "Call end() of the inner Camera first" : "Camera.end() needs begin() first");
        endLast();
    }

    /// Ends cameras that a script left open, for example because of an exception.
    void unwind(size_t depth) {
        if (active.size() <= depth) return;
        ofLogWarning("ofxChoc") << "Camera.end() was not called";
        while (active.size() > depth) endLast();
    }

    void clear() {
        while (!active.empty()) endLast();
        ObjectStore<ofNode>::clear();
    }

private:
    // Same as ofCamera::end(), but also works after the camera was destroyed.
    void endLast() {
        active.pop_back();
        ofPopView();
    }
};

/// Restores the depth of open cameras when a call into JavaScript returns.
struct Scope {
    Store& store;
    size_t depth;
    explicit Scope(Store& s) : store(s), depth(s.active.size()) {}
    ~Scope() { store.unwind(depth); }
    Scope(const Scope&) = delete;
    Scope& operator=(const Scope&) = delete;
};

inline ofNode& find(const Store& store, const choc::value::Value* id) {
    if (auto* o = store.get(int(numVal(id, -1)))) return *o;
    throw std::runtime_error("Node was destroyed");
}

/// The native functions need unit vectors and skew the node otherwise.
inline glm::vec3 axis(float x, float y, float z) {
    const glm::vec3 v(x, y, z);
    const float length = glm::length(v);
    if (!(length > 0)) throw std::invalid_argument("The rotation axis has no length");
    return v / length;
}

inline glm::vec3 axis(const glm::vec3& v) { return axis(v.x, v.y, v.z); }

inline glm::quat quaternion(float w, float x, float y, float z) {
    const glm::quat q(w, x, y, z);
    const float length = glm::length(q);
    if (!(length > 0)) throw std::invalid_argument("The quaternion has no length");
    return q / length;
}

inline glm::quat quaternion(const glm::quat& q) { return quaternion(q.w, q.x, q.y, q.z); }

/// The native function recurses endlessly for cycles, and keeps the global
/// transform only if the parent is not rotated or scaled.
inline void setParent(ofNode& node, ofNode& parent, bool keepGlobal) {
    for (const ofNode* p = &parent; p; p = p->getParent())
        if (p == &node) throw std::invalid_argument("A node cannot be its own parent or ancestor");
    if (!keepGlobal) return node.setParent(parent);
    const auto position = node.getGlobalPosition();
    const auto orientation = node.getGlobalOrientation();
    const auto scale = node.getGlobalScale();
    const auto outer = parent.getGlobalScale();
    if (outer.x == 0 || outer.y == 0 || outer.z == 0) throw std::invalid_argument("The parent has a scale of 0");
    node.setParent(parent);
    node.setGlobalPosition(position);
    node.setGlobalOrientation(orientation);
    node.setScale(scale / outer);
}

/// The native function misplaces the up vector of nodes with a parent, and
/// breaks the node if the up vector points to the target.
inline void lookAt(ofNode& node, const glm::vec3& target, const glm::vec3& up) {
    const auto back = node.getGlobalPosition() - target;
    if (!(glm::length(back) > 0)) return;
    const auto z = glm::normalize(back);
    const auto side = glm::cross(up, z);
    if (glm::length(side) <= 1e-6f * glm::length(up)) return node.lookAt(target);
    const auto x = glm::normalize(side);
    node.setGlobalOrientation(glm::quat_cast(glm::mat3(x, glm::cross(z, x), z)));
}

inline void lookAt(ofNode& node, const ofNode& target, const glm::vec3& up) {
    lookAt(node, target.getGlobalPosition(), up);
}

/// The native class sets the automatic distance in an update event after the first
/// begin(). The first frame is wrong, and all others too without mouse input.
struct EasyCam : ofEasyCam {
    using ofEasyCam::begin;

    void begin(const ofRectangle& viewport) override {
        if (autoDistance && !positioned) setDistance(getImagePlaneDistance(viewport));
        ofEasyCam::begin(viewport);
    }

    void reset() {
        ofEasyCam::reset();
        if (autoDistance) positioned = false;
    }

    void setAutoDistance(bool enabled) {
        ofEasyCam::setAutoDistance(enabled);
        autoDistance = enabled;
        if (enabled) positioned = false;
    }

    /// The native setter does not change the interaction. The first match wins,
    /// so interactions with a key must come before the one without.
    void setTranslationKey(char key) {
        const int left = OF_MOUSE_BUTTON_LEFT;
        const char old = getTranslationKey();
        ofEasyCam::setTranslationKey(key);
        if (!hasInteraction(TRANSFORM_TRANSLATE_XY, left, old)) return;
        removeInteraction(TRANSFORM_TRANSLATE_XY, left, old);
        const bool rotates = hasInteraction(TRANSFORM_ROTATE, left);
        if (rotates) removeInteraction(TRANSFORM_ROTATE, left);
        addInteraction(TRANSFORM_TRANSLATE_XY, left, key);
        if (rotates) addInteraction(TRANSFORM_ROTATE, left);
    }

    /// The native flag has no effect.
    void enableMouseMiddleButton() {
        ofEasyCam::enableMouseMiddleButton();
        if (!hasInteraction(OF_MOUSE_BUTTON_MIDDLE, -1)) addInteraction(TRANSFORM_TRANSLATE_XY, OF_MOUSE_BUTTON_MIDDLE);
    }

    void disableMouseMiddleButton() {
        ofEasyCam::disableMouseMiddleButton();
        removeInteraction(TRANSFORM_TRANSLATE_XY, OF_MOUSE_BUTTON_MIDDLE);
    }

protected:
    void onPositionChanged() override {
        ofEasyCam::onPositionChanged();
        positioned = true;
    }

private:
    bool autoDistance = true;
    bool positioned = false;
};

} // namespace ofxChocNodes
