#pragma once
#include "ofMain.h"
#include "../libs/choc/gui/choc_WebView.h"
#include "../libs/choc/gui/choc_DesktopWindow.h"
#include "./ofBindings/0-12-2/bindings_webview.h"

namespace ofxChoc
{
    class WebView
    {
    public:
        struct Event
        {
            std::string name;
            ofJson value;
        };
        struct DomEvent
        {
            std::string selector;
            std::string eventName;
            ofJson value;
        };
        WebView()
        {
            choc::ui::WebView::Options opts;
            opts.enableDebugMode = true;
            _webview = std::make_unique<choc::ui::WebView>(opts);
            _webview->addInitScript(
                R"xxx(
    window.___ofxChoc2Js = function(event, value) {
        if (ofxChoc.listeners[event]) {
            for(var i = 0; i < ofxChoc.listeners[event].length; i++){
                ofxChoc.listeners[event][i](value);
            }
        }
    }; 
    window.ofxChoc = {
        listeners: Object.create(null),
        addListener: function (event, callback) {
            if(!this.listeners[event]){
                this.listeners[event] = []
            }
            const callbacks = this.listeners[event];
            callbacks.push(callback);
            return () => {
                const index = callbacks.indexOf(callback);
                if (index >= 0) callbacks.splice(index, 1);
                if (!callbacks.length) delete this.listeners[event];
            };
        },
        bindTexture: function (name, image) {
            return this.addListener("texture:" + name, ({data}) => {
                image.src = "data:image/png;base64," + data;
            });
        },
        notifyEvent: function (event, value) {
            ___js2ofxChoc(event, value);
        }
    };
)xxx");
        };
        ~WebView()
        {
            if (embedded) detachEmbedded();
        }
        void setup(std::string title = "ofxChoc::WebView", bool registerOfFunctionBindings = false)
        {
            choc::ui::setWindowsDPIAwareness();
            if (embedded) detachEmbedded();
            if (!_window)
                _window.reset(new choc::ui::DesktopWindow({100, 100, 800, 600}));
            _window->setContent(_webview->getViewHandle());
            _window->setWindowTitle(title);
            _window->setResizable(true);
            _window->setMinimumSize(300, 300);
            _window->setMaximumSize(1500, 1200);
            _window->toFront();
            bindEvents(registerOfFunctionBindings);
        }

        // Coordinates use the same top-left origin and units as openFrameworks.
        bool setupEmbedded(float x, float y, float width, float height, bool registerOfFunctionBindings = false);
        void setEmbeddedBounds(float x, float y, float width, float height);
private:
        bool embedded = false;
        bool attachEmbedded();
#ifdef TARGET_LINUX
        ofEventListener gtkUpdate;
        void *gtkHost = nullptr;
#endif
        void detachEmbedded();
private:
        void bindEvents(bool registerOfFunctionBindings)
        {
            // Bind the JavaScript function to the C++ callback
            _webview->bind("___js2ofxChoc", [this](const choc::value::ValueView &args) -> choc::value::Value
                           {
        auto message = "___js2ofxChoc() called with args: " + choc::json::toString(args);

        Event event;
        auto payload = ofJson::parse(choc::json::toString(args));
        // TODO: proper error handling
        event.name = payload[0];
        event.value = payload[1];

        if(event.name == "dom"){
            DomEvent domEvent;
            domEvent.eventName = event.value["eventName"].get<std::string>();
            domEvent.selector = event.value["selector"].get<std::string>();
            domEvent.value = event.value["event"];
            _domEvent.notify(domEvent);
        }else{
            _event.notify(event);
        }

            return choc::value::createString(message); });

            if(registerOfFunctionBindings){
                registerOfBindings(getWebViewPtr());
            }
        }

public:
        void update()
        {
        }
        void navigate(std::string url)
        {
            _webview->navigate(url);
        }
        void setHTML(std::string html)
        {
            _webview->setHTML(html);
        }
        // Call on the GL thread after drawing. Returns false on readback or encoding failure.
        bool sendTexture(const std::string &name, const ofTexture &texture);

        void notifyEvent(std::string event, ofJson value)
        {
            std::string js = "window.___ofxChoc2Js(";
            js += ofJson(event).dump();
            js += ", ";
            js += value.dump();
            js += ")";
            _webview->evaluateJavascript(js);
        }

        choc::ui::WebView *getWebViewPtr()
        {
            return _webview.get();
        }
        void addDomListener(std::string selector, std::string event)
        {
            std::string js = R"(
        function serializeEvent(event) {
            const commonProps = {
                isTrusted: event.isTrusted,
                type: event.type,
                timeStamp: event.timeStamp
            };

            let specificProps = {};

            if (event instanceof MouseEvent) {
                specificProps = {
                    screenX: event.screenX,
                    screenY: event.screenY,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    ctrlKey: event.ctrlKey,
                    shiftKey: event.shiftKey,
                    altKey: event.altKey,
                    metaKey: event.metaKey,
                    button: event.button,
                    buttons: event.buttons,
                    relatedTarget: event.relatedTarget,
                    x: event.x,
                    y: event.y,
                    offsetX: event.offsetX,
                    offsetY: event.offsetY,
                    pageX: event.pageX,
                    pageY: event.pageY,
                    movementX: event.movementX,
                    movementY: event.movementY,
                    region: event.region
                };
            } else if (event instanceof KeyboardEvent) {
                specificProps = {
                    key: event.key,
                    code: event.code,
                    location: event.location,
                    ctrlKey: event.ctrlKey,
                    shiftKey: event.shiftKey,
                    altKey: event.altKey,
                    metaKey: event.metaKey,
                    repeat: event.repeat,
                    isComposing: event.isComposing,
                    charCode: event.charCode,
                    keyCode: event.keyCode,
                    which: event.which
                };
            } else if (event instanceof Event && event.type === 'load') {
                specificProps = {
                    // Add any specific properties for the load event if necessary
                };
            } else if (event instanceof Event) {
                specificProps = {
                    // Handle other common events and their properties
                };
            }

            return ({ ...commonProps, ...specificProps });
        }
    )";

            if (selector == "window")
            {
                js += "window.addEventListener('";
            }
            else if (selector == "document")
            {
                js += "document.addEventListener('";
            }
            else
            {
                js += "document.querySelector('";
                js += selector;
                js += "').addEventListener('";
            }

            js += event;
            js += "', function(e){ const serializedEvent = serializeEvent(e); window.ofxChoc.notifyEvent('dom', {selector: '" + selector + "', eventName: '" + event + "', event: serializedEvent}); });";

            _webview->evaluateJavascript(js);
        }

        std::unique_ptr<choc::ui::DesktopWindow> _window;
        std::unique_ptr<choc::ui::WebView> _webview;
        ofEvent<Event> _event;
        ofEvent<DomEvent> _domEvent;
    };
};
