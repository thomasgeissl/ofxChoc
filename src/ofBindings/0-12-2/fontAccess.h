#pragma once
#include "ofMain.h"
#include "helpers.h"
#include "textureStore.h"
#include <cmath>
#include <stdexcept>
#include <vector>
#include <ft2build.h>
#include FT_FREETYPE_H
#ifdef TARGET_OSX
#include <CoreText/CoreText.h>
#endif

namespace ofxChocFonts {

/// Finds the file of a font like the native function. Empty if unknown.
inline of::filesystem::path findFile(const of::filesystem::path& name) {
    const auto path = ofToDataPathFS(name);
    if (of::filesystem::exists(path)) return path;
#ifdef TARGET_OSX
    auto family = ofPathToString(name);
    if (family == OF_TTF_SANS) family = "Helvetica Neue";
    else if (family == OF_TTF_SERIF) family = "Times New Roman";
    else if (family == OF_TTF_MONO) family = "Menlo Regular";
    const auto text = CFStringCreateWithCString(nullptr, family.c_str(), kCFStringEncodingUTF8);
    if (!text) return {};
    const auto descriptor = CTFontDescriptorCreateWithNameAndSize(text, 0);
    const auto url = static_cast<CFURLRef>(CTFontDescriptorCopyAttribute(descriptor, kCTFontURLAttribute));
    UInt8 buffer[PATH_MAX] = {};
    if (url) {
        CFURLGetFileSystemRepresentation(url, true, buffer, PATH_MAX);
        CFRelease(url);
    }
    CFRelease(descriptor);
    CFRelease(text);
    return of::filesystem::path(reinterpret_cast<const char*>(buffer));
#else
    return {};
#endif
}

/// Loads every glyph like the native function, which reads invalid memory if a glyph
/// has no outline, such as color emoji, and builds images of any size.
inline bool isLoadable(const ofTrueTypeFontSettings& s, const of::filesystem::path& path) {
    const auto fail = [&](const std::string& reason) {
        ofLogError("ofTrueTypeFont") << "Cannot load " << s.fontName << ": " << reason;
        return false;
    };
    FT_Library library = nullptr;
    if (FT_Init_FreeType(&library)) return fail("FreeType is not available");
    const std::unique_ptr<FT_LibraryRec_, decltype(&FT_Done_FreeType)> libraryOwner(library, FT_Done_FreeType);
    FT_Face face = nullptr;
    if (FT_New_Face(library, ofPathToString(path).c_str(), s.index, &face)) return fail("it is not a font or has no font with this index");
    const std::unique_ptr<FT_FaceRec_, decltype(&FT_Done_Face)> faceOwner(face, FT_Done_Face);
    if (!FT_IS_SCALABLE(face)) return fail("it has no outlines");
    if (FT_Set_Char_Size(face, s.fontSize * 64, s.fontSize * 64, s.dpi, s.dpi)) return fail("the size is not supported");

    const double limit = double(ofGetMaxTextureSize()) * ofGetMaxTextureSize();
    double area = 0;
    for (auto& r : s.ranges)
        for (uint32_t c = r.begin; c <= r.end; ++c) {
            if (FT_Load_Glyph(face, FT_Get_Char_Index(face, c), s.antialiased ? FT_LOAD_FORCE_AUTOHINT : FT_LOAD_DEFAULT))
                return fail("the glyph of character " + ofToString(c) + " is damaged");
            const auto& metrics = face->glyph->metrics;
            area += (metrics.width / 64.0 + 2) * (metrics.height / 64.0 + 2);
            if (area > limit) return fail("the glyphs of this size do not fit into a texture");
            const auto error = FT_Render_Glyph(face->glyph, s.antialiased ? FT_RENDER_MODE_NORMAL : FT_RENDER_MODE_MONO);
            const auto& bitmap = face->glyph->bitmap;
            if (bitmap.width == 0 || bitmap.rows == 0) continue;
            if (error || !bitmap.buffer) return fail("character " + ofToString(c) + " has no outline");
            if (bitmap.pixel_mode != (s.antialiased ? FT_PIXEL_MODE_GRAY : FT_PIXEL_MODE_MONO))
                return fail(std::string("it contains bitmaps for this size. Use another size or load it ") + (s.antialiased ? "without" : "with") + " antialiasing");
        }
    return true;
}

/// Gives access to protected members, which some replacements of native functions need.
struct Font : ofTrueTypeFont {
    static inline int globalDpi = 96; // the native value is private
    static void setGlobalDpi(int dpi) {
        globalDpi = dpi;
        ofTrueTypeFont::setGlobalDpi(dpi);
    }

    void requireLoaded() const {
        if (!isLoaded()) throw std::runtime_error("Font is not loaded");
    }

    void requireContours() const {
        requireLoaded();
        if (!settings.contours) throw std::runtime_error("Load the Font with contours to use its shapes");
    }

    ofTexture* texture() { return isLoaded() && isUsingTexture() ? &texAtlas : nullptr; }

    bool loadChecked(ofTrueTypeFontSettings s) {
        if (s.dpi == 0) s.dpi = globalDpi;
        if (s.ranges.empty()) s.ranges.push_back(ofUnicode::Latin1Supplement);
        // Without its glyph, spaces have no width.
        const auto space = [](const ofUnicode::range& r) { return r.begin <= ' ' && ' ' <= r.end; };
        if (std::none_of(s.ranges.begin(), s.ranges.end(), space)) s.ranges.push_back(ofUnicode::Space);
        const auto path = findFile(s.fontName);
        if (!path.empty() && !isLoadable(s, path)) {
            bLoadedOk = false;
            return false;
        }
        return load(s);
    }

    /// The native function reads out of bounds for characters without a glyph, such as tabs.
    void drawShapes(const std::string& text, float x, float y) const {
        if (isLoaded()) requireContours();
        else ofLogError("ofTrueTypeFont") << "drawStringAsShapes(): font not allocated";
        iterateString(text, x, y, true, [&](uint32_t c, glm::vec2 p) {
            if (isValidGlyph(c)) drawCharAsShape(c, p.x, p.y, ofIsVFlipped(), ofGetStyle().bFill);
        });
    }

    /// Moving a native path discards its simplification.
    std::vector<ofPath> shapes(const std::string& text, bool vflip = true, bool filled = true) const {
        requireContours();
        auto result = getStringAsPoints(text, vflip, filled);
        if (settings.simplifyAmt > 0)
            for (auto& path : result) path.simplify(settings.simplifyAmt);
        return result;
    }

    /// The native function drops glyphs that reach over the edge. This makes room for them.
    /// The first baseline is at getLineHeight() + getDescenderHeight(), as in C++.
    std::shared_ptr<ofTexture> stringTexture(const std::string& text) const {
        requireLoaded();
        struct Item { ofPixels pixels; int x, y; };
        std::vector<Item> items;
        const int baseline = int(getLineHeight() + getDescenderHeight());
        int left = 0, top = 0, right = 1, bottom = std::max(1, int(std::ceil(getLineHeight())));
        const auto grow = [&](int x, int y, int w, int h) {
            left = std::min(left, x);
            top = std::min(top, y);
            right = std::max(right, x + w);
            bottom = std::max(bottom, y + h);
        };
        iterateString(text, 0, 0, true, [&](uint32_t c, glm::vec2 p) {
            // From right to left and for spaces, the position is already behind the character.
            const bool space = c == ' ' || c == '\t';
            float advance = 0;
            if (settings.direction == OF_TTF_LEFT_TO_RIGHT && c != ' ')
                advance = c == '\t' ? 4 * spaceSize * getGlyphProperties(' ').advance : getGlyphProperties(c).advance;
            grow(int(std::floor(p.x)), int(p.y), int(std::ceil(advance)) + 1, int(std::ceil(getLineHeight())));
            if (space) return;
            auto g = loadGlyph(c);
            if (!g.pixels.isAllocated()) return;
            const int x = int(std::lround(p.x + g.props.xmin)), y = int(std::lround(p.y + g.props.ymin)) + baseline;
            grow(x, y, int(g.pixels.getWidth()), int(g.pixels.getHeight()));
            items.push_back({ std::move(g.pixels), x, y });
        });

        const size_t width = size_t(right - left), height = size_t(bottom - top);
        ofxChocTextures::requireSize(width, height);
        ofPixels all;
        all.allocate(width, height, OF_PIXELS_GRAY_ALPHA);
        all.set(0, 255);
        all.set(1, 0);
        for (auto& item : items)
            for (size_t y = 0; y < item.pixels.getHeight(); ++y)
                for (size_t x = 0; x < item.pixels.getWidth(); ++x) {
                    const int alpha = item.pixels[(y * item.pixels.getWidth() + x) * 2 + 1];
                    auto& target = all[((size_t(item.y - top) + y) * width + size_t(item.x - left) + x) * 2 + 1];
                    target = uint8_t(alpha + target * (255 - alpha) / 255);
                }
        auto texture = std::make_shared<ofTexture>();
        ofxChocTextures::load(*texture, true, all);
        return texture;
    }
};

/// Reads settings that JavaScript has checked and written as JSON.
inline ofTrueTypeFontSettings parse(const std::string& text) {
    const auto json = ofJson::parse(text);
    ofTrueTypeFontSettings s(json.at("fontName").get<std::string>(), json.at("fontSize").get<int>());
    s.antialiased = json.value("antialiased", s.antialiased);
    s.contours = json.value("contours", s.contours);
    s.simplifyAmt = json.value("simplifyAmt", s.simplifyAmt);
    s.dpi = json.value("dpi", s.dpi);
    s.index = json.value("index", s.index);
    s.direction = ofTrueTypeFontDirection(json.value("direction", 0));
    for (auto& r : json.value("ranges", ofJson::array())) s.ranges.emplace_back(r.at("begin").get<uint32_t>(), r.at("end").get<uint32_t>());
    return s;
}

inline ofTrueTypeFontSettings settings(const std::string& name, int size = 12, bool antialiased = true, bool full = true,
                                       bool contours = false, float simplify = 0, int dpi = 0) {
    ofTrueTypeFontSettings s(name, size);
    s.antialiased = antialiased;
    s.contours = contours;
    s.simplifyAmt = simplify;
    s.dpi = dpi;
    s.ranges = { full ? ofUnicode::Latin1Supplement : ofUnicode::Latin };
    return s;
}

inline std::string json(const ofUnicode::range& r) {
    return "{begin:" + ofToString(r.begin) + ",end:" + ofToString(r.end) + "}";
}

inline std::string json(const std::initializer_list<ofUnicode::range>& ranges) {
    std::string result = "[";
    for (auto& r : ranges) result += json(r) + ",";
    return result + "]";
}

} // namespace ofxChocFonts
