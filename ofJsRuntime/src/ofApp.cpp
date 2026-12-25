#include "ofApp.h"

ofApp::ofApp() : _watcher(nullptr), _replMode(true), _gameLoopMode(false)
{
    ofLogNotice("ofJsRuntime") << "starting in repl mode";
}
ofApp::ofApp(std::filesystem::path path, bool gameLoopActive, bool watch) : _path(path), _replMode(false), _gameLoopMode(gameLoopActive)
{
  if(watch){
    _watcher = std::make_unique<choc::file::Watcher>(_path, [this](const auto&) {
      _reloadPending = true;
    });
  }
  ofLogNotice("ofJsRuntime") << "starting in file mode";
}
void ofApp::setup()
{
  _jsRuntime.setup();
  if(!_path.empty()){
    _jsRuntime.loadChocons(_path.parent_path());
    _jsRuntime.evaluateFile(_path, _gameLoopMode);
  }
  if(_replMode){
    _jsRuntime.startRepl();
  }
}

void ofApp::update()
{
  // QuickJS and OpenGL resources must stay on the main thread.
  if (_reloadPending.exchange(false))
    _jsRuntime.evaluateFile(_path, _gameLoopMode);
  _jsRuntime.update();
}

void ofApp::draw()
{
  _jsRuntime.draw();
}

void ofApp::exit()
{
  _jsRuntime.onExit();
}

void ofApp::keyPressed(int key)
{
  _jsRuntime.onKeyPressed(key);
}

void ofApp::keyReleased(int key)
{
  _jsRuntime.onKeyReleased(key);
}

void ofApp::mouseMoved(int x, int y)
{
  _jsRuntime.onMouseMoved(x, y);
}

void ofApp::mouseDragged(int x, int y, int button)
{
  _jsRuntime.onMouseDragged(x, y, button);
}

void ofApp::mousePressed(int x, int y, int button)
{
  _jsRuntime.onMousePressed(x, y, button);
}

void ofApp::mouseReleased(int x, int y, int button)
{
  _jsRuntime.onMouseReleased(x, y, button);
}

void ofApp::mouseScrolled(int x, int y, float scrollX, float scrollY)
{
  _jsRuntime.onMouseScrolled(x, y, scrollX, scrollY);
}

void ofApp::mouseEntered(int x, int y)
{
  _jsRuntime.onMouseEntered(x, y);
}

void ofApp::mouseExited(int x, int y)
{
  _jsRuntime.onMouseExited(x, y);
}

void ofApp::windowResized(int w, int h)
{
  _jsRuntime.onWindowResized(w, h);
}

void ofApp::dragEvent(ofDragInfo dragInfo)
{
  _jsRuntime.onDragEvent(dragInfo);
}

void ofApp::gotMessage(ofMessage msg)
{
  _jsRuntime.onMessage(msg);
}
