#pragma once
#include "ofMain.h"
#include "ofJson.h"
#include "ofXml.h"
#include "ofxGui.h"
#include "fontAccess.h"
#include "helpers.h"
#include "parameterAccess.h"
#include "registry.h"
#include <cmath>
#include <functional>
#include <limits>
#include <memory>
#include <stdexcept>

// Panels that share parameters with JavaScript, see "Panels" in tools/bindings/README.md.
namespace ofxChocGui {

using ofxChocParameters::Listeners;

/// Reaches the protected members of native groups, of which scripts may not know the exact class.
struct Access : ofxGuiGroup {
    static ofParameterGroup& group(ofxGuiGroup& gui) { return gui.*(&Access::parameters); }
    static of::filesystem::path& file(ofxGuiGroup& gui) { return gui.*(&Access::filename); }

    template<typename Control, typename T>
    static ofxBaseGui* create(ofxGuiGroup& gui, ofParameter<T>& p, float height = defaultHeight) {
        using Create = ofxBaseGui* (ofxGuiGroup::*)(ofParameter<T>&, float, float);
        return (gui.*static_cast<Create>(&Access::template createGuiElement<Control, T>))(p, 0, height);
    }
    static ofxGuiGroup* createGroup(ofxGuiGroup& gui, const std::string& name) {
        return static_cast<ofxGuiGroup*>((gui.*(&Access::createGuiGroup))(ofParameterGroup(name)));
    }
    static float pickerHeight(const ofxGuiGroup& gui) { return gui.getWidth() / 9.f * 16.f; }

    /// Like the native add(), which also adds the parameter to a group. A temporary group
    /// there would cut the link from a group to its parent.
    static void attach(ofxGuiGroup& gui, ofxBaseGui* control) {
        (gui.*(&Access::collection)).push_back(control);
        control->unregisterMouseEvents();
        control->setParent(&gui);
        gui.sizeChangedCB();
    }
};

/// Settings that all panels share. A hot reload restores them.
struct Defaults : ofxBaseGui {
    struct Values {
        ofColor header, background, border, text, fill;
        int padding, width, height;
        ofEventOrder priority;
        float scale;
        bool useFont;
    };
    static Values get() {
        return { headerBackgroundColor, backgroundColor, borderColor, textColor, fillColor,
                 textPadding, defaultWidth, defaultHeight, defaultEventsPriority, hiDpiScale, useTTF };
    }
    static void set(const Values& v) {
        headerBackgroundColor = v.header;
        backgroundColor = v.background;
        borderColor = v.border;
        textColor = v.text;
        fillColor = v.fill;
        textPadding = v.padding;
        defaultWidth = v.width;
        defaultHeight = v.height;
        defaultEventsPriority = v.priority;
        hiDpiScale = v.scale;
        useTTF = v.useFont;
    }
    /// The native function uses a font that failed to load, and crashes for some files.
    static bool setFont(const std::string& path, int size, bool antialiased, bool fullCharacterSet, int dpi) {
        const auto settings = ofxChocFonts::settings(path, size, antialiased, fullCharacterSet, false, 0, dpi ? dpi : ofxChocFonts::Font::globalDpi);
        const auto file = ofxChocFonts::findFile(path);
        if (file.empty() || ofxChocFonts::isLoadable(settings, file)) loadFont(settings);
        else return useTTF = false;
        return fontLoaded = useTTF = font.isLoaded();
    }
};

struct Panel : ofxPanel {
    ofEventListener loading, saving;
};

/// Holds panels, and controls that keep their panel alive.
struct Store {
    std::function<void(int panel, const std::string& file, bool saving)> icon;

    Store() : defaults(Defaults::get()) {}
    Store(const Store&) = delete;

    int add(std::shared_ptr<ofxBaseGui> gui) {
        flush();
        return guis.add(std::move(gui));
    }
    ofxBaseGui* get(int id) const { return guis.get(id); }

    /// The panel may be handling the mouse event that led to this call.
    void remove(int id) {
        const auto found = guis.items.find(id);
        if (found == guis.items.end()) return;
        expired.push_back(std::move(found->second));
        guis.items.erase(found);
        flush();
    }
    void clear() {
        guis.clear();
        expired.clear();
        Defaults::set(defaults);
    }
    /// Without shaders, drawing a control crashes in the macOS driver after its font has changed.
    void checkFont() const {
        if (!ofIsGLProgrammableRenderer() && !guis.items.empty())
            throw std::logic_error("Set the font before creating panels, or use OpenGL 3.2");
    }
    /// Text that was laid out with another font has to be laid out again.
    void refresh() {
        for (auto& gui : guis.items) gui.second->sizeChangedCB();
    }

    /// Gives a control to JavaScript, as part of the panel that belongs to an id.
    choc::value::Value share(int id, ofxBaseGui* control) {
        if (!control) return {};
        const int kind = dynamic_cast<Panel*>(control) ? 2 : dynamic_cast<ofxGuiGroup*>(control) ? 1 : 0;
        std::shared_ptr<ofxBaseGui> owner = guis.items.at(id);
        return choc::value::createObject("", "kind", kind, "id", add(std::shared_ptr<ofxBaseGui>(owner, control)));
    }

    int createPanel() {
        auto panel = std::make_shared<Panel>();
        std::weak_ptr<Panel> weak = panel;
        const auto listen = [this, weak](bool saving) {
            return [this, weak, saving] {
                if (auto p = weak.lock()) {
                    ++Listeners::running();
                    if (icon) icon(guis.add(p), ofPathToString(Access::file(*p)), saving);
                    --Listeners::running();
                }
                return true; // replaces the native function
            };
        };
        panel->loading = panel->loadPressedE.newListener(std::function<bool()>(listen(false)));
        panel->saving = panel->savePressedE.newListener(std::function<bool()>(listen(true)));
        return add(panel);
    }

private:
    ObjectStore<ofxBaseGui> guis;
    std::vector<std::shared_ptr<ofxBaseGui>> expired;
    const Defaults::Values defaults;

    void flush() {
        if (!Listeners::running()) expired.clear();
    }
};

inline ofxBaseGui* create(ofxGuiGroup& gui, ofAbstractParameter& p, const std::string& style);

inline void fill(ofxGuiGroup& gui, const ofParameterGroup& group) {
    for (const auto& p : group) Access::attach(gui, create(gui, *p, ""));
    Access::group(gui) = group;
}

/// Creates the control for a parameter.
inline ofxBaseGui* create(ofxGuiGroup& gui, ofAbstractParameter& p, const std::string& style) {
    const auto kind = ofxChocParameters::kindOf(p);
    if (style == "label") {
        if (kind == "string") return Access::create<ofxLabel>(gui, p.cast<std::string>());
        throw std::invalid_argument("A label needs a Parameter with a string");
    }
    if (style == "picker") {
        if (kind == "color") return Access::create<ofxColorPicker_<unsigned char>>(gui, p.cast<ofColor>(), Access::pickerHeight(gui));
        throw std::invalid_argument("A color picker needs a Parameter with a color");
    }
    const bool field = style == "field";
    if (kind == "string") return Access::create<ofxInputField<std::string>>(gui, p.cast<std::string>());
    if (kind == "int") {
        auto& number = p.cast<int>();
        // A slider cannot show all numbers.
        const bool endless = number.getMin() == std::numeric_limits<int>::lowest() || number.getMax() == std::numeric_limits<int>::max();
        return field || endless ? Access::create<ofxInputField<int>>(gui, number) : Access::create<ofxSlider<int>>(gui, number);
    }
    if (kind == "float") {
        auto& number = p.cast<double>();
        const bool endless = !std::isfinite(float(number.getMax()) - float(number.getMin()));
        return field || endless ? Access::create<ofxInputField<double>>(gui, number) : Access::create<ofxSlider<double>>(gui, number);
    }
    if (field) throw std::invalid_argument("An input field needs a Parameter with a number or string");
    if (kind == "void") return Access::create<ofxButton>(gui, p.cast<void>());
    if (kind == "bool") return Access::create<ofxToggle>(gui, p.cast<bool>());
    if (kind == "vec2") return Access::create<ofxVecSlider_<glm::vec2>>(gui, p.cast<glm::vec2>());
    if (kind == "vec3") return Access::create<ofxVecSlider_<glm::vec3>>(gui, p.cast<glm::vec3>());
    if (kind == "color") {
        auto* slider = static_cast<ofxGuiGroup*>(Access::create<ofxColorSlider>(gui, p.cast<ofColor>()));
        // The sliders find their channel by name, which failed for colors named "g", "b" or "a".
        ofParameterGroup channels(p.getName());
        for (size_t i = 0; i < 4; ++i) channels.add(slider->getControl(i)->getParameter());
        Access::group(*slider) = channels;
        return slider;
    }
    if (kind == "rect") return Access::create<ofxRectangleSlider>(gui, p.cast<ofRectangle>());
    if (kind == "group") {
        auto* child = Access::createGroup(gui, p.getName());
        fill(*child, p.castGroup());
        return child;
    }
    throw std::invalid_argument("No control for this type of Parameter");
}

/// The controls of a vector, rectangle or color are groups too.
inline void checkGroup(ofxGuiGroup& gui) {
    if (typeid(gui) != typeid(ofxGuiGroup) && typeid(gui) != typeid(Panel))
        throw std::invalid_argument("This control belongs to a single Parameter");
}

/// Adds a parameter to a panel and to its group.
inline void add(ofxGuiGroup& gui, ofAbstractParameter& p, const std::string& style) {
    checkGroup(gui);
    ofxChocParameters::Group group(std::make_shared<ofParameterGroup>(Access::group(gui)));
    group.check(p);
    auto* control = create(gui, p, style);
    group.reference->add(p);
    Access::attach(gui, control);
}

inline void setup(ofxPanel& panel, const ofParameterGroup& group, const std::string& file, float x, float y) {
    const auto copy = group; // of the reference, which may be the one of the panel
    panel.setup(copy.getName(), file, x, y);
    fill(panel, copy);
}

/// Empties a panel. The native function also forgets the name.
inline void clear(ofxGuiGroup& gui) {
    if (typeid(gui) != typeid(Panel)) throw std::invalid_argument("Only a Panel can be cleared");
    const auto name = gui.getName();
    gui.clear();
    Access::group(gui) = ofParameterGroup(name);
}

/// The native minimize() of a color that is already minimized loses the colors of its header.
inline void minimize(ofxGuiGroup& gui) {
    if (!gui.isMinimized()) gui.minimize();
}
inline void minimizeAll(ofxGuiGroup& gui) {
    for (size_t i = 0; i < gui.getNumControls(); ++i)
        if (auto* group = dynamic_cast<ofxGuiGroup*>(gui.getControl(i))) minimize(*group);
}

inline void setName(ofxBaseGui& gui, const std::string& name) {
    auto* panel = dynamic_cast<Panel*>(&gui);
    if (!panel) throw std::invalid_argument("Set the name of a Parameter before adding it");
    ofxChocParameters::Group(std::make_shared<ofParameterGroup>(Access::group(*panel))).setName(name);
    panel->sizeChangedCB();
}

inline bool saveXml(ofxBaseGui& gui, const std::string& file) {
    ofXml xml;
    if (ofFile::doesFileExist(file) && !xml.load(file)) return false;
    gui.saveTo(xml);
    return xml.save(file);
}

inline bool loadXml(ofxBaseGui& gui, const std::string& file) {
    ofXml xml;
    if (!ofFile::doesFileExist(file) || !xml.load(file)) return false;
    gui.loadFrom(xml);
    return true;
}

inline void bind(choc::javascript::Context& ctx, Store& store) {
    ctx.registerFunction("_ofxGui_setFont", [&store](choc::javascript::ArgumentList v) -> choc::value::Value {
        store.checkFont();
        const bool loaded = Defaults::setFont(fromJS<std::string>(v[0]), fromJS<int>(v[1]), fromJS<bool>(v[2]), fromJS<bool>(v[3]), fromJS<int>(v[4]));
        store.refresh();
        return toJS(loaded);
    });
    ctx.registerFunction("_ofxGui_setBitmapFont", [&store](choc::javascript::ArgumentList) -> choc::value::Value {
        store.checkFont();
        ofxGuiSetBitmapFont();
        store.refresh();
        return {};
    });
    ctx.run("if (!globalThis.ofx) globalThis.ofx = {};");
}

} // namespace ofxChocGui
