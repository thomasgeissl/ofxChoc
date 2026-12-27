#include "../../exampleShared/debugOverlay.h"
#include "ofApp.h"

void ofApp::setup()
{
    loadSpeed();
    loadTexts();

    // A callback for one file or folder. It runs before update(), so it can also load textures.
    _watcher.watch("speed.txt", [this](const ofxChoc::FileChange &) { loadSpeed(); });
    _watcher.watch("texts", [this](const ofxChoc::FileChange &) { loadTexts(); });

    // An event for everything that the watcher watches.
    ofAddListener(_watcher.changed, this, &ofApp::fileChanged);
}

void ofApp::draw()
{
    ofDrawCircle(ofMap(std::sin(ofGetElapsedTimef() * _speed * 8), -1, 1, 0, ofGetWidth()), ofGetHeight() / 2, 54);
    ofDrawBitmapString(_texts, 20, 30);
    ofxChocExamples::drawDebugOverlay();
}

void ofApp::loadSpeed()
{
    _speed = ofToFloat(ofBufferFromFile("speed.txt").getText());
}

void ofApp::loadTexts()
{
    ofDirectory folder("texts");
    folder.allowExt("txt");
    folder.listDir();
    folder.sort();
    _texts.clear();
    for (const auto &file : folder.getFiles())
        _texts += file.getFileName() + ": " + ofBufferFromFile(file.path()).getText() + "\n";
}

void ofApp::fileChanged(ofxChoc::FileChange &change)
{
    const char *types[] = {"created", "modified", "removed"};
    ofLogNotice() << types[change.type] << " " << change.path.filename();
}
