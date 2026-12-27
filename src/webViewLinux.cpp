#ifdef __linux__
#include "ofMain.h"
#if defined(TARGET_LINUX) && !defined(TARGET_RASPBERRY_PI_LEGACY)
#include "webView.h"
#include <gdk/gdkx.h>
#include <cmath>

namespace ofxChoc {
bool WebView::attachEmbedded()
{
    auto *view = static_cast<GtkWidget *>(_webview->getViewHandle());
    if (!view || !GDK_IS_X11_DISPLAY(gtk_widget_get_display(view))) {
        ofLogError("ofxChoc") << "Embedding requires GTK X11. Start with GDK_BACKEND=x11.";
        return false;
    }
    const Window host = ofGetX11Window();
    if (!host) return false;

    // GTK owns the widget hierarchy. GLFW owns the parent X window.
    auto *display = gtk_widget_get_display(view);
    auto *parent = gdk_x11_window_foreign_new_for_display(display, host);
    if (!parent) return false;
    auto *plug = gtk_plug_new(0);
    gtk_container_add(GTK_CONTAINER(plug), view);
    gtk_widget_realize(plug);
    gdk_window_reparent(gtk_widget_get_window(plug), parent, 0, 0);
    g_object_unref(parent);
    gtkHost = plug;
    gtk_widget_show_all(plug);
    gtk_widget_grab_focus(view);

    // GLFW pumps its own X connection, not the GLib main context.
    gtkUpdate = ofEvents().update.newListener([](ofEventArgs &) {
        for (int i = 0; i < 32 && g_main_context_iteration(nullptr, FALSE); ++i) {}
    });
    return true;
}

void WebView::setEmbeddedBounds(float x, float y, float width, float height)
{
    if (!embedded || ofGetWidth() <= 0 || ofGetHeight() <= 0) return;
    auto *plug = static_cast<GtkWidget *>(gtkHost);
    auto *window = gtk_widget_get_window(plug);
    XWindowAttributes host{};
    if (!window || !XGetWindowAttributes(ofGetX11Display(), ofGetX11Window(), &host)) return;
    const float scale = gtk_widget_get_scale_factor(plug);
    const float sx = host.width / scale / ofGetWidth();
    const float sy = host.height / scale / ofGetHeight();
    const int w = std::max(1L, std::lround(width * sx));
    const int h = std::max(1L, std::lround(height * sy));
    gtk_window_resize(GTK_WINDOW(plug), w, h);
    gdk_window_move_resize(window, std::lround(x * sx), std::lround(y * sy), w, h);
}

void WebView::detachEmbedded()
{
    gtkUpdate.unsubscribe();
    auto *plug = static_cast<GtkWidget *>(gtkHost);
    gtk_container_remove(GTK_CONTAINER(plug), GTK_WIDGET(_webview->getViewHandle()));
    gtk_widget_destroy(plug);
    gtkHost = nullptr;
    embedded = false;
}
}
#endif
#endif
