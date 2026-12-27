#include "webView.h"
#include "utils.h"
#include <FreeImage.h>

bool ofxChoc::WebView::sendTexture(const std::string &name, const ofTexture &texture)
{
    if (!texture.isAllocated()) return false;
    // Static FreeImage builds need the PNG plugin registered before first use.
    struct FreeImageSession {
        FreeImageSession() { FreeImage_Initialise(); }
        ~FreeImageSession() { FreeImage_DeInitialise(); }
    };
    static FreeImageSession session;
    ofPixels pixels;
    texture.readToPixels(pixels);
    if (!pixels.isAllocated()) return false;
    if (pixels.getNumChannels() == 1) pixels.setNumChannels(3);
    if (pixels.getNumChannels() != 3 && pixels.getNumChannels() != 4) return false;

#if FREEIMAGE_COLORORDER == FREEIMAGE_COLORORDER_BGR
    pixels.swapRgb();
#endif
    std::unique_ptr<FIBITMAP, decltype(&FreeImage_Unload)> bitmap(
        FreeImage_ConvertFromRawBits(pixels.getData(), pixels.getWidth(), pixels.getHeight(),
            pixels.getBytesStride(), pixels.getBitsPerPixel(), FI_RGBA_RED_MASK,
            FI_RGBA_GREEN_MASK, FI_RGBA_BLUE_MASK, TRUE), FreeImage_Unload);
    std::unique_ptr<FIMEMORY, decltype(&FreeImage_CloseMemory)> stream(
        FreeImage_OpenMemory(), FreeImage_CloseMemory);
    if (!bitmap || !stream || !FreeImage_SaveToMemory(FIF_PNG, bitmap.get(), stream.get(), PNG_Z_BEST_SPEED))
        return false;

    BYTE *data = nullptr;
    DWORD size = 0;
    if (!FreeImage_AcquireMemory(stream.get(), &data, &size)) return false;
    notifyEvent("texture:" + name, {{"data", utils::base64_encode(data, size)},
        {"width", pixels.getWidth()}, {"height", pixels.getHeight()}});
    return true;
}

namespace ofxChoc {
#ifdef TARGET_OSX
bool attachView(void *, void *);
void positionView(void *, float, float, float, float);
void detachView(void *);
bool WebView::attachEmbedded()
{
    return attachView(ofGetCocoaWindow(), _webview->getViewHandle());
}
#endif

bool WebView::setupEmbedded(float x, float y, float width, float height, bool registerBindings)
{
    if (_window || embedded || !attachEmbedded())
        return false;
    embedded = true;
    setEmbeddedBounds(x, y, width, height);
    bindEvents(registerBindings);
    return true;
}

#ifdef TARGET_OSX
void WebView::setEmbeddedBounds(float x, float y, float width, float height)
{
    const float w = ofGetWidth(), h = ofGetHeight();
    if (embedded && w > 0 && h > 0)
        positionView(_webview->getViewHandle(), x / w, y / h, width / w, height / h);
}

void WebView::detachEmbedded()
{
    detachView(_webview->getViewHandle());
    embedded = false;
}
#elif !defined(TARGET_WIN32) && (!defined(TARGET_LINUX) || defined(TARGET_RASPBERRY_PI_LEGACY))
bool WebView::attachEmbedded() { return false; }
void WebView::setEmbeddedBounds(float, float, float, float) {}
void WebView::detachEmbedded() {}
#endif
}
