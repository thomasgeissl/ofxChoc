#pragma once
#include "ofMain.h"
#include "registry.h"
#include "generatedVec2.h"
#include "generatedVec3.h"
#include "generatedRect.h"
#include "generatedColor.h"
#include "generatedPolyline.h"
#include "generatedMesh.h"
#include "generatedPath.h"
#include "generatedPixels.h"
#include "pixelAccess.h"
#include "generatedImage.h"
#include "generatedTexture.h"
#include "generatedFbo.h"
#include "generatedShader.h"
#include "generatedFont.h"
#include "generatedUnicode.h"
#include "generatedAlphabet.h"
#include "generatedNode.h"
#include "generatedCamera.h"
#include "generatedEasyCam.h"
#include "generatedLight.h"
#include "generatedShadow.h"
#include "generatedMaterial.h"
#include "generatedCubeMap.h"
#include "generatedVideoPlayer.h"
#include "generatedVideoGrabber.h"
#include "generatedSoundPlayer.h"
#include "generatedSoundStream.h"
#include "generatedSerial.h"
#include "generatedFile.h"
#include "generatedDirectory.h"
#include "generatedParameter.h"
#include "generatedParameterGroup.h"
#include "generatedXmlAttribute.h"
#include "generatedXml.h"
#include "generatedURLLoader.h"
#include "textureAccess.h"
#include "ownership.h"
#include "timers.h"
#include "dialogAccess.h"
#if __has_include("ofxGui.h")
#define OFXCHOC_GUI 1
#include "generatedBaseGui.h"
#include "generatedGuiGroup.h"
#include "generatedPanel.h"
#include "generatedGui.h"
#endif

// ── Registry ─────────────────────────────────────────────────────────────────
// Holds all C++ objects created from JavaScript.
// Call clear() on hot-reload so stale pointers are released before the new
// script runs.

struct Registry {
    ofxChocFbos::Store              fbos;
    ObjectStore<ofImage>            images;
    ofxChocShaders::Store           shaders;
    ObjectStore<ofMesh>             meshes;
    ObjectStore<ofxChocVideo::Player> videoPlayers;
    ObjectStore<ofxChocVideo::Grabber> videoGrabbers;
    ObjectStore<ofxChocSound::Player> soundPlayers;
    ObjectStore<ofxChocSound::Stream> soundStreams;
    ObjectStore<ofxChocFonts::Font> fonts;
    ofxChocNodes::Store             nodes;
    ObjectStore<ofxChocSerial::Port> serials;
    ObjectStore<ofxChocFiles::File> files;
    ObjectStore<ofxChocFiles::Directory> directories;
    ObjectStore<ofxChocParameters::Parameter> parameters;
    ObjectStore<ofxChocParameters::Group> parameterGroups;
    ofxChocParameters::Listeners    parameterListeners;
    ObjectStore<ofxChocXml::Node>   xmls;
    ObjectStore<ofxChocXml::Attribute> xmlAttributes;
#ifdef OFXCHOC_GUI
    ofxChocGui::Store               guis;
#endif
    ObjectStore<ofPolyline>         polylines;
    ObjectStore<ofPath>             paths;
    ObjectStore<ofPixels>           pixels;
    ObjectStore<ofBuffer>           buffers;
    ofxChocUrls::Loader             urls { buffers };
    ofxChocTimers::Timers           timers;
    ofxChocDialogs::Dialogs         dialogs;
    ofxChocTextures::Store          textures;
    ofxChocMaterials::Store         materials;
    ofxChocCubeMaps::Store          cubeMaps;

    Registry() {
        materials.textures = &textures;
        materials.shaders = &shaders;
        cubeMaps.materials = &materials;
        cubeMaps.shaders = &shaders;
    }
    Registry(const Registry&) = delete;
    Registry& operator=(const Registry&) = delete;

    // Closes the materials, shaders, cameras, shadow passes and FBOs that a call into JavaScript leaves open.
    struct Scope {
        ofxChocFbos::Scope fbos;
        ofxChocLights::Scope shadows;
        ofxChocNodes::Scope nodes;
        ofxChocShaders::Scope shaders;
        ofxChocMaterials::Scope materials; // destroyed first
        explicit Scope(Registry& r) : fbos(r.fbos), nodes(r.nodes), shaders(r.shaders), materials(r.materials) {}
    };

    // Objects whose wrappers hold an ownership token, see ownership.h.
    void release(const std::string& kind, int id) {
        if (kind == "path") paths.remove(id);
        else if (kind == "image") images.remove(id);
        else if (kind == "fbo") fbos.remove(id);
        else if (kind == "shader") shaders.remove(id);
        else if (kind == "font") fonts.remove(id);
        else if (kind == "videoplayer") videoPlayers.remove(id);
        else if (kind == "videograbber") videoGrabbers.remove(id);
        else if (kind == "soundplayer") soundPlayers.remove(id);
        else if (kind == "soundstream") soundStreams.remove(id);
        else if (kind == "serial") serials.remove(id);
        else if (kind == "file") files.remove(id);
        else if (kind == "directory") directories.remove(id);
        else if (kind == "parameter") parameters.remove(id);
        else if (kind == "parametergroup") parameterGroups.remove(id);
        else if (kind == "buffer") buffers.remove(id);
        else if (kind == "xml") xmls.remove(id);
        else if (kind == "xmlattribute") xmlAttributes.remove(id);
#ifdef OFXCHOC_GUI
        else if (kind == "basegui") guis.remove(id);
#endif
        else if (kind == "texture") textures.remove(id);
        else if (kind == "material") materials.remove(id);
        else if (kind == "cubemap") cubeMaps.remove(id);
    }

    // Memory that scripts may copy through typed arrays, see ownership.h.
    ofxChocOwnership::Bytes access(const std::string& kind, int id) {
        if (kind == "buffer") {
            auto* buffer = buffers.get(id);
            if (!buffer) throw std::runtime_error("Buffer was destroyed");
            return { reinterpret_cast<uint8_t*>(buffer->getData()), size_t(buffer->size()) };
        }
        if (kind != "pixels") throw std::runtime_error("No typed array access to this object");
        auto* object = pixels.get(id);
        if (!object) throw std::runtime_error("Pixels was destroyed");
        return { object->getData(), object->size() };
    }

    void clear() {
        urls.clear();
        timers.clear();
        dialogs.clear();
        materials.clear();
        cubeMaps.clear();
        shaders.clear();
        nodes.clear();
        textures.clear();
        fbos.clear();
        images.clear();
        meshes.clear();
        videoPlayers.clear();
        videoGrabbers.clear();
        soundPlayers.clear();
        soundStreams.clear();
        fonts.clear();
        serials.clear();
        files.clear();
        directories.clear();
#ifdef OFXCHOC_GUI
        guis.clear();
#endif
        parameterListeners.clear();
        parameters.clear();
        parameterGroups.clear();
        xmls.clear();
        xmlAttributes.clear();
        polylines.clear();
        paths.clear();
        pixels.clear();
        buffers.clear();
    }
};

// ── Registration ─────────────────────────────────────────────────────────────
// Call once after registerOfBindings() so that `of` already exists.
// Each binding file registers its C++ functions and defines a JS class.
// At the end we attach all classes onto the global `of` object.

inline void registerOfObjectBindings(choc::javascript::Context& ctx, ofxChocDirect::Engine& engine, Registry& reg)
{
    ofxChocGenerated::vec2::bind(ctx);
    ofxChocGenerated::vec3::bind(ctx);
    ofxChocGenerated::rect::bind(ctx);
    ofxChocGenerated::registerColor(ctx);
    ofxChocGenerated::polyline::bind(ctx, engine, reg.polylines);
    ofxChocGenerated::mesh::bind(ctx, engine, reg.meshes);
    ofxChocGenerated::path::bind(ctx, reg.paths, reg.polylines, reg.meshes);
    ofxChocGenerated::pixels::bind(ctx, engine, reg.pixels);
    ofxChocGenerated::image::bind(ctx, reg.images, reg.pixels, reg.buffers);
    ofxChocGenerated::texture::bind(ctx, reg.textures, reg.pixels, reg.buffers, reg.meshes);
    ofxChocGenerated::fbo::bind(ctx, reg.fbos, reg.pixels);
    ofxChocGenerated::shader::bind(ctx, reg.shaders);
    ofxChocGenerated::font::bind(ctx, reg.fonts, reg.paths, reg.meshes, reg.pixels, reg.textures);
    ofxChocGenerated::node::bind(ctx, engine, reg.nodes);
    ofxChocGenerated::camera::bind(ctx, engine, reg.nodes);
    ctx.run("of.Camera = Camera;"); // the base class of EasyCam
    ofxChocGenerated::easycam::bind(ctx, engine, reg.nodes);
    ofxChocGenerated::light::bind(ctx, reg.nodes);
    ofxChocGenerated::shadow::bind(ctx, reg.nodes);
    ofxChocGenerated::material::bind(ctx, reg.materials);
    ofxChocGenerated::cubemap::bind(ctx, reg.cubeMaps);
    ofxChocGenerated::videoplayer::bind(ctx, reg.videoPlayers, reg.pixels);
    ofxChocGenerated::videograbber::bind(ctx, reg.videoGrabbers, reg.pixels);
    ofxChocGenerated::soundplayer::bind(ctx, reg.soundPlayers);
    ofxChocGenerated::soundstream::bind(ctx, reg.soundStreams);
    ofxChocGenerated::serial::bind(ctx, reg.serials);
    ofxChocGenerated::file::bind(ctx, reg.files, reg.buffers);
    ofxChocGenerated::directory::bind(ctx, reg.directories, reg.files);
    ofxChocParameters::bindListeners(ctx, reg.parameters, reg.parameterGroups, reg.parameterListeners);
    reg.parameterListeners.call = [&ctx, &reg](int listener, const ofAbstractParameter* changed) {
        const int id = changed ? reg.parameters.add(std::make_shared<ofxChocParameters::Parameter>(changed->newReference())) : -1;
        Registry::Scope scope(reg);
        try {
            ctx.evaluateExpression("_ofParameter_notify(" + ofToString(listener) + "," + ofToString(id) + ")");
        } catch (choc::javascript::Error& e) {
            ofLogError("ofJsRuntime") << e.what();
        }
    };
    ofxChocGenerated::parameter::bind(ctx, reg.parameters, reg.parameterGroups);
    ofxChocGenerated::parametergroup::bind(ctx, reg.parameterGroups);
    ofxChocGenerated::xmlattribute::bind(ctx, reg.xmlAttributes);
    ofxChocGenerated::xml::bind(ctx, reg.xmls, reg.xmlAttributes);
#ifdef OFXCHOC_GUI
    ofxChocGui::bind(ctx, reg.guis);
    reg.guis.icon = [&ctx, &reg](int panel, const std::string& file, bool saving) {
        Registry::Scope scope(reg);
        try {
            ctx.evaluateExpression("_ofxGui_icon(" + ofToString(panel) + "," + ofJson(file).dump() + "," + (saving ? "true" : "false") + ")");
        } catch (choc::javascript::Error& e) {
            ofLogError("ofJsRuntime") << e.what();
        }
    };
    ofxChocGenerated::basegui::bind(ctx, reg.guis, reg.parameters, reg.parameterGroups);
    ofxChocGenerated::guigroup::bind(ctx, reg.guis, reg.parameters, reg.parameterGroups);
    ofxChocGenerated::panel::bind(ctx, reg.guis, reg.parameterGroups);
    registerGeneratedGui(ctx);
#endif
    ofxChocUrls::bind(ctx, reg.urls);
    const auto call = [&ctx, &reg](const std::string& expression) {
        Registry::Scope scope(reg);
        try {
            ctx.evaluateExpression(expression);
        } catch (choc::javascript::Error& e) {
            ofLogError("ofJsRuntime") << e.what();
        }
    };
    reg.urls.respond = [call](int id) { call("_ofURL_respond(" + ofToString(id) + ")"); };
    reg.urls.report = [call](int id, float progress) { call("_ofURL_progress(" + ofToString(id) + "," + ofToString(progress) + ")"); };
    registerGeneratedURLLoader(ctx);
    ofxChocTimers::bind(ctx, reg.timers);
    reg.timers.fire = [call](int id) { call("_ofTimers_fire(" + ofToString(id) + ")"); };
    ofxChocDialogs::bind(ctx, reg.dialogs);
    reg.dialogs.respond = [call](int id, const ofJson& answer) {
        // Names of files on Linux may contain invalid characters.
        call("_ofDialogs_respond(" + ofToString(id) + "," + answer.dump(-1, ' ', true, ofJson::error_handler_t::replace) + ")");
    };
    registerGeneratedUnicode(ctx);
    registerGeneratedAlphabet(ctx);
    ofxChocTextures::bind(ctx, reg.textures, reg.images, reg.fbos, reg.videoPlayers, reg.videoGrabbers, reg.shaders, reg.fonts);

    // Attach to the global `of` namespace so users write e.g. new of.Fbo()
    try {
        ctx.evaluateExpression(R"(
of.Fbo          = Fbo;
of.Image        = Image;
of.Shader       = Shader;
of.Mesh         = Mesh;
of.VideoPlayer  = VideoPlayer;
of.VideoGrabber = VideoGrabber;
of.SoundPlayer  = SoundPlayer;
of.SoundStream  = SoundStream;
of.Font         = Font;
of.EasyCam      = EasyCam;
of.Light        = Light;
of.Shadow       = Shadow;
of.Material     = Material;
of.CubeMap      = CubeMap;
of.Serial       = Serial;
of.Vec2         = Vec2;
of.Vec3         = Vec3;
of.Color        = Color;
of.Rect         = Rect;
of.Polyline     = Polyline;
of.Path         = Path;
of.Pixels       = Pixels;
of.Texture      = Texture;
of.insidePoly   = (...a) => new Polyline(a.pop()).inside(...a);
)");
        engine.findPrototypes();
    } catch (choc::javascript::Error& e) {
        ofLogError("ofxChoc") << "objectBindings namespace: " << e.what();
    }
}
