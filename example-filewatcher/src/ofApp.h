#pragma once

#include "ofMain.h"
#include "ofxChoc.h"

// Change bin/data/speed.txt, or add and edit files in bin/data/texts, while the app runs.
class ofApp : public ofBaseApp
{
public:
    void setup() override;
    void draw() override;

private:
    void loadSpeed();
    void loadTexts();
    void fileChanged(ofxChoc::FileChange &change);

    ofxChoc::FileWatcher _watcher;
    float _speed = 0;
    std::string _texts;
};
