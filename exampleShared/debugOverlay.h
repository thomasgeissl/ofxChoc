#pragma once

#include "ofMain.h"

namespace ofxChocExamples {
inline void drawDebugOverlay()
{
    const auto stats = ofToString(ofGetFrameRate(), 1) + " FPS  |  "
        + ofToString(ofGetLastFrameTime() * 1000, 1) + " ms  |  "
        + ofToString(ofGetWidth()) + " x " + ofToString(ofGetHeight());
    ofDrawBitmapStringHighlight(stats, 12, ofGetHeight() - 14,
                                ofColor(12, 18, 26, 220), ofColor(128, 245, 204));
}
}
