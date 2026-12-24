#ifdef __APPLE__
#import <Cocoa/Cocoa.h>

namespace ofxChoc {
bool attachView(void *window, void *handle)
{
    NSWindow *host = (__bridge NSWindow *)window;
    NSView *view = (__bridge NSView *)handle;
    if (!host.contentView || !view) return false;
    [host.contentView addSubview:view];
    return view.window == host;
}

void positionView(void *handle, float x, float y, float w, float h)
{
    NSView *view = (__bridge NSView *)handle;
    NSView *parent = view.superview;
    NSRect bounds = parent.bounds;
    view.frame = NSMakeRect(x * bounds.size.width,
        (parent.isFlipped ? y : 1 - y - h) * bounds.size.height,
        w * bounds.size.width, h * bounds.size.height);
}

void detachView(void *handle)
{
    [(__bridge NSView *)handle removeFromSuperview];
}
}
#endif
