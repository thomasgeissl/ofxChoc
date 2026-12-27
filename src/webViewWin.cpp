#ifdef _WIN32
#include "webView.h"
#include <cmath>

namespace ofxChoc {
bool WebView::attachEmbedded()
{
    HWND host = ofGetWin32Window();
    HWND child = static_cast<HWND>(_webview->getViewHandle());
    if (!IsWindow(host) || !IsWindow(child)) return false;

    const LONG_PTR style = GetWindowLongPtr(child, GWL_STYLE);
    SetWindowLongPtr(child, GWL_STYLE, (style & ~WS_POPUP) | WS_CHILD | WS_CLIPSIBLINGS);
    SetLastError(ERROR_SUCCESS);
    if (!SetParent(child, host) && GetLastError() != ERROR_SUCCESS) {
        SetWindowLongPtr(child, GWL_STYLE, style);
        return false;
    }
    // Prevent OpenGL repaints from drawing over the browser.
    SetWindowLongPtr(host, GWL_STYLE, GetWindowLongPtr(host, GWL_STYLE) | WS_CLIPCHILDREN);
    return true;
}

void WebView::setEmbeddedBounds(float x, float y, float width, float height)
{
    if (!embedded || ofGetWidth() <= 0 || ofGetHeight() <= 0) return;
    HWND child = static_cast<HWND>(_webview->getViewHandle());
    RECT area{};
    if (!GetClientRect(GetParent(child), &area)) return;
    const float sx = float(area.right) / ofGetWidth();
    const float sy = float(area.bottom) / ofGetHeight();
    SetWindowPos(child, HWND_TOP, std::lround(x * sx), std::lround(y * sy),
                 std::lround(width * sx), std::lround(height * sy),
                 SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW);
}

void WebView::detachEmbedded()
{
    HWND child = static_cast<HWND>(_webview->getViewHandle());
    if (IsWindow(child)) {
        ShowWindow(child, SW_HIDE);
        SetParent(child, nullptr);
        SetWindowLongPtr(child, GWL_STYLE, (GetWindowLongPtr(child, GWL_STYLE) & ~WS_CHILD) | WS_POPUP);
    }
    embedded = false;
}
}
#endif
