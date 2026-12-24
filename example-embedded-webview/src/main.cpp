#include "ofMain.h"
#include <cstdlib>
#include "ofxChoc.h"
#include "../../exampleShared/debugOverlay.h"

class EmbeddedDemo : public ofBaseApp {
    ofxChoc::WebView panel;
    ofEventListener listener;
    float speed = 1, radius = 32, phase = 0;
    bool paused = false;
    const bool smokeTest = std::getenv("OFXCHOC_SMOKE_TEST") != nullptr;
    bool ready = false, resized = false;
    float panelWidth() const { return std::min(320.f, ofGetWidth() * .45f); }

public:
    void setup() override {
        ofSetWindowTitle("ofxChoc | Embedded webview");
        ofSetCircleResolution(96);
        if (!panel.setupEmbedded(0, 0, panelWidth(), ofGetHeight())) {
            ofLogError() << "Could not attach the webview";
            ofExit(1);
            return;
        }
        listener = panel._event.newListener([this](ofxChoc::WebView::Event &e) {
            if (e.name == "speed" && e.value.is_number()) speed = e.value.get<float>();
            if (e.name == "radius" && e.value.is_number()) radius = e.value.get<float>();
            if (e.name == "paused" && e.value.is_boolean()) paused = e.value.get<bool>();
            if (e.name == "ready") ready = true;
        });
        panel.setHTML(R"html(
<!doctype html><meta name="viewport" content="width=device-width">
<style>
body{margin:0;padding:32px 22px;background:#172333;color:#eef6ff;font:15px/1.5 system-ui}
small,output{color:#7ee6cb;font-weight:600}small{letter-spacing:2px}
h1{font-size:26px;margin:6px 0}p{color:#afbed1;margin:0 0 32px}
output{float:right}input,button{width:100%;margin:12px 0 24px;accent-color:#7ee6cb}
button{border:0;border-radius:8px;padding:12px;background:#7ee6cb;color:#102433;font:bold 15px system-ui}
</style>
<small>ofxChoc / WEBVIEW</small><h1>Orbit controls</h1>
<p>HTML controls drive the native drawing on the right. Both share one window.</p>
<label>Speed <output>1.0×</output><input id="speed" type="range" min="0" max="4" step=".1" value="1"></label>
<label>Radius <output>32 px</output><input id="radius" type="range" min="6" max="70" value="32"></label>
<button>Pause</button>
<script>
for(const input of document.querySelectorAll('input')) input.oninput=()=>{
  input.previousElementSibling.value=input.id==='speed'?Number(input.value).toFixed(1)+'×':input.value+' px';
  ofxChoc.notifyEvent(input.id,+input.value);
};
let paused=false;
document.querySelector('button').onclick=function(){
  paused=!paused; this.textContent=paused?'Resume':'Pause'; ofxChoc.notifyEvent('paused',paused);
};
ofxChoc.notifyEvent('ready',true);
</script>)html");
    }

    void windowResized(int w, int h) override {
        panel.setEmbeddedBounds(0, 0, panelWidth(), h);
    }

    void update() override {
        if (smokeTest) {
            if (ready && !resized) {
                resized = true;
                ofSetWindowShape(840, 540);
                panel.getWebViewPtr()->evaluateJavascript(R"js(
                    for (const input of document.querySelectorAll('input')) {
                        input.value = input.max;
                        input.dispatchEvent(new Event('input'));
                    }
                    document.querySelector('button').click();
                )js");
            }
            if (resized && paused && speed == 4 && radius == 70 && ofGetWidth() == 840)
                ofExit(0);
            else if (ofGetElapsedTimef() > 15)
                ofExit(2);
        }
        if (!paused) phase += ofGetLastFrameTime() * speed;
    }

    void draw() override {
        ofBackground(10, 17, 28);
        const float left = panelWidth(), w = ofGetWidth() - left;
        ofPushMatrix();
        ofTranslate(left, 0);
        const float x = w / 2, y = ofGetHeight() / 2;
        const float orbit = std::min(x, y) * .65f;
        ofNoFill();
        ofSetColor(58, 79, 101);
        ofDrawCircle(x, y, orbit);
        ofFill();
        ofSetColor(126, 230, 203);
        ofDrawCircle(x, y, 5);
        ofSetColor(255, 156, 80);
        ofDrawCircle(x + orbit * cos(phase), y + orbit * sin(phase), radius);
        ofxChocExamples::drawDebugOverlay();
        ofPopMatrix();
    }
};

int main() {
    ofSetupOpenGL(980, 620, OF_WINDOW);
    return ofRunApp(new EmbeddedDemo());
}
