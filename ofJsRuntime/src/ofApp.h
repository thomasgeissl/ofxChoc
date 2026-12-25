#pragma once

#include "ofMain.h"
#include "jsRuntime.h"
#include "platform/choc_FileWatcher.h"

class ofApp : public ofBaseApp
{

public:
    ofApp();
    ofApp(std::filesystem::path path, bool gameLoopActive = true, bool watch = false);
    void setup();
    void update();
    void draw();
    void exit();

    void keyPressed(int key);
    void keyReleased(int key);
    void mouseMoved(int x, int y);
    void mouseDragged(int x, int y, int button);
    void mousePressed(int x, int y, int button);
    void mouseReleased(int x, int y, int button);
    void mouseScrolled(int x, int y, float scrollX, float scrollY);
    void mouseEntered(int x, int y);
    void mouseExited(int x, int y);
    void windowResized(int w, int h);
    void dragEvent(ofDragInfo dragInfo);
    void gotMessage(ofMessage msg);

    ofxChoc::JsRuntime _jsRuntime;
    std::filesystem::path _path;
    std::atomic<bool> _reloadPending{false};
    std::unique_ptr<choc::file::Watcher> _watcher;

    bool _replMode;
    bool _gameLoopMode;
};
