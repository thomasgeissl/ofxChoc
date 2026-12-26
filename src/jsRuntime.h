#pragma once
#include "ofMain.h"
#include "../libs/choc/javascript/choc_javascript_QuickJS.h"
#include "../libs/choc/javascript/choc_javascript_Console.h"
#include <thread>
#include <atomic>
#include <string>
#include <set>
#include <dlfcn.h>
#include "./ofBindings/0-12-2/bindings.h"
#include "./ofBindings/0-12-2/objectBindings.h"
#include "./ofBindings/0-12-2/ownership.h"

namespace ofxChoc
{
    class JsRuntime
    {
    public:
        JsRuntime() 
            : _context(createContext()),
              _replActive(false), 
              _gameLoopActive(false),
              _currentInput(""),
              _newInput(false) 
        {
            registerBuiltins();
        }

    private:
        bool _evaluatedFile = false;
        bool _scriptReady = false;
        std::filesystem::path _statePath;
        std::string _hotState = "{}";
        ofxChocModules::Files _files;
        ofxChocOwnership::Context* _engine = nullptr; // inside _context

        // The functions of modules are not global, so this makes the callbacks known to the runtime.
        static std::string exposeCallbacks()
        {
            std::string code;
            for (const char* name : { "setup", "update", "draw", "exit", "keyPressed", "keyReleased", "mouseMoved", "mouseDragged",
                                      "mousePressed", "mouseReleased", "mouseScrolled", "mouseEntered", "mouseExited",
                                      "windowResized", "dragEvent", "gotMessage", "urlResponse" })
                code += std::string("if (typeof ") + name + " !== 'undefined') Object.defineProperty(globalThis, '" + name
                    + "', { get: () => " + name + ", configurable: true });\n";
            return code;
        }

        choc::javascript::Context createContext()
        {
            return ofxChocOwnership::createContext([this](const std::string& kind, int id) {
                _registry.release(kind, id);
            }, [this](const std::string& kind, int id) {
                return _registry.access(kind, id);
            }, _files, _engine);
        }

        void registerBuiltins()
        {
            choc::javascript::registerConsoleFunctions(_context);
            registerOfBindings(_context, *_engine);
            registerOfObjectBindings(_context, *_engine, _registry);
        }

    public:
        ~JsRuntime()
        {
            stopRepl();
            _context = {}; // Release native callbacks before unloading their libraries.
            for (auto* h : _addonHandles)
                dlclose(h);
        }

        void setup()
        {
        }

        void loadChocons(const std::filesystem::path& scriptDir)
        {
#if defined(TARGET_OSX)
            const std::string ext = ".dylib";
#else
            const std::string ext = ".so";
#endif
            std::vector<std::filesystem::path> searchPaths = {
                scriptDir / "chocons",
                std::filesystem::path(ofToDataPath("chocons", true))
            };

            std::set<std::string> loaded;
            for (auto& dir : searchPaths) {
                if (!std::filesystem::exists(dir)) continue;
                for (auto& entry : std::filesystem::directory_iterator(dir)) {
                    if (entry.path().extension() != ext) continue;
                    std::string stem = entry.path().stem().string();
                    if (loaded.count(stem)) continue;

                    void* handle = dlopen(entry.path().c_str(), RTLD_LAZY | RTLD_LOCAL);
                    if (!handle) {
                        ofLogError("ofJsRuntime") << "addon load failed: " << dlerror();
                        continue;
                    }
                    using RegisterFn = void(*)(choc::javascript::Context&);
                    auto fn = (RegisterFn)dlsym(handle, "ofxChoc_registerChocon");
                    if (!fn) {
                        ofLogWarning("ofJsRuntime") << entry.path().filename().string() << ": no ofxChoc_registerChocon symbol, skipping";
                        dlclose(handle);
                        continue;
                    }
                    fn(_context);
                    _addonHandles.push_back(handle);
                    loaded.insert(stem);
                    ofLogNotice("ofJsRuntime") << "loaded chocon: " << entry.path().filename().string();
                }
            }
        }

        void startRepl(){
            _replActive = true;
            _inputThread = std::thread([this]() {
                while (_replActive) {
                    std::string input;
                    std::getline(std::cin, input);
                    if(!input.empty()){
                        _currentInput = input;
                        _newInput = true;
                    }
                }
            });
        }
        void stopRepl(){
            _replActive = false;
            if (_inputThread.joinable()) {
                _inputThread.join(); 
            }
        }
        void startGameLoop(){
            _gameLoopActive = true;
        }
        void stopGameLoop(){
            _gameLoopActive = false;
        }

        bool exists(std::string name){
            std::string expression = "typeof " + name + " === 'function'";
            return _context.evaluateExpression(expression).getBool();
        }

        void invoke(const std::string& expression){
            Registry::Scope scope(_registry);
            try {
                _context.evaluateExpression(expression);
            } catch(choc::javascript::Error& e) {
                ofLogError("ofJsRuntime") << e.what();
            }
        }

        bool invokeChecked(const std::string& expression){
            Registry::Scope scope(_registry);
            try {
                _context.evaluateExpression(expression);
                return true;
            } catch(choc::javascript::Error& e) {
                ofLogError("ofJsRuntime") << e.what();
                return false;
            }
        }

        bool evaluateFile(std::filesystem::path path, bool gameLoopActive){
            stopGameLoop();
            if (!std::filesystem::is_regular_file(path))
            {
                ofLogError("ofJsRuntime") << "File not found: " << path;
                return false;
            }
            // Keep only opt-in JSON data from the last successful sketch.
            if (_statePath != path) {
                _statePath = path;
                _hotState = "{}";
            } else if (_scriptReady) {
                try {
                    _hotState = _context.evaluateExpression("JSON.stringify(globalThis.__ofSketchState)").getString();
                } catch (const std::exception& e) {
                    ofLogWarning("ofJsRuntime") << "Cannot serialize useState values: " << e.what();
                }
            }
            _scriptReady = false;
            // A new global scope also removes lexical declarations and obsolete callbacks.
            if (_evaluatedFile) {
                _context = createContext();
                _registry.clear();
                registerBuiltins();
                for (auto* h : _addonHandles) {
                    using ClearFn = void(*)();
                    using RegisterFn = void(*)(choc::javascript::Context&);
                    if (auto clear = (ClearFn)dlsym(h, "ofxChoc_clearChocon"))
                        clear();
                    // loadChocons only keeps handles with a registration function.
                    auto bind = (RegisterFn)dlsym(h, "ofxChoc_registerChocon");
                    bind(_context);
                }
            }
            // Even a failed evaluation can leave declarations behind.
            _evaluatedFile = true;

            Registry::Scope scope(_registry);
            _files.clear();
            _files.main = ofxChocModules::Files::nameOf(path);
            const auto source = _files.read(_files.main);
            try{
                _context.evaluateExpression("var __dirname = " + ofJson(path.parent_path().generic_string()).dump() + ";");
                _context.evaluateExpression("var __ofSketchState = JSON.parse(" + ofJson(_hotState).dump() + ");");
                _context.run(R"js(
                    (() => {
                        globalThis.hotState = __ofSketchState.named ??= {};
                        const slots = __ofSketchState.hooks ??= [];
                        let next = 0;
                        globalThis.useState = initial => {
                            if (next < 0) throw Error("Call useState at the top level of the sketch");
                            const index = next++;
                            if (!(index in slots))
                                slots[index] = typeof initial === "function" ? initial() : initial;
                            const read = () => slots[index];
                            const write = update => {
                                slots[index] = typeof update === "function" ? update(read()) : update;
                            };
                            return [read, write];
                        };
                        globalThis.__ofFinishHooks = () => {
                            slots.length = next;
                            next = -1;
                        };
                    })();
                )js");
                _engine->evaluateFile(_files.main, source.value_or(""), exposeCallbacks());
                _context.run("__ofFinishHooks(); delete globalThis.__ofFinishHooks;");
            }catch(const std::exception& e){
                ofLogError("ofJsRuntime") << "JS error in " << path << ": " << e.what();
                _gameLoopActive = false;
                return false;
            }
            if(exists("setup")){
                if (!invokeChecked("setup()")) {
                    _gameLoopActive = false;
                    return false;
                }
            }
            _scriptReady = true;
            _gameLoopActive = gameLoopActive;
            return true;
        }

        /// Whether the sketch or a file that it imports was saved since evaluateFile(). Call this in each frame.
        bool filesChanged() { return _files.changed(); }

        /// Downloads modules from the web again instead of using those from earlier. Call this before evaluateFile().
        void reloadWebModules() { _files.web.reload = true; }

        void update()
        {
            if (_newInput) {
                _newInput = false; // Reset the flag
                Registry::Scope scope(_registry);
                std::cout << "Evaluating input: " << _currentInput << std::endl;
                try
                {
                    auto result = _context.evaluateExpression(_currentInput);

                    if (result.isVoid())
                    {
                        std::cout << "undefined" << std::endl;
                    }
                    else
                    {
                        auto resultType = result.getType();
                        if(result.isBool()){
                            auto value = result.getBool();
                            if(value){
                                std::cout << "true" << std::endl;
                            }else{
                                std::cout << "false" << std::endl;
                            }

                        }
                        if(result.isFloat()){
                            std::cout << result.getFloat64() << std::endl;
                        }
                        else if(result.isFloat32()){
                            std::cout << result.getFloat32() << std::endl;
                        }
                        else if(result.isFloat64()){
                            std::cout << result.getFloat64() << std::endl;
                        }
                        else if(result.isInt()){
                            std::cout << result.getInt64() << std::endl;
                        }
                        else if(result.isInt32()){
                            std::cout << result.getInt32() << std::endl;
                        }
                        else if(result.isInt64()){
                            std::cout << result.getInt64() << std::endl;
                        }

                    }
                }
                catch (const std::exception &e)
                {
                    std::cerr << "Error: " << e.what() << std::endl;
                }
            }
            if(_gameLoopActive){
                if(exists("update")){
                    invoke("update()");
                }
            }
        }

        void draw(){
            if(_gameLoopActive){
                if(exists("draw")){
                    invoke("draw()");
                }
            }
        }

        void onKeyPressed(int key)
        {
            if(_gameLoopActive && exists("keyPressed"))
                invoke("keyPressed("+ofToString(key)+")");
        }
        void onKeyReleased(int key)
        {
            if(_gameLoopActive && exists("keyReleased"))
                invoke("keyReleased("+ofToString(key)+")");
        }
        void onMouseMoved(int x, int y)
        {
            if(_gameLoopActive && exists("mouseMoved"))
                invoke("mouseMoved("+ofToString(x)+","+ofToString(y)+")");
        }
        void onMouseDragged(int x, int y, int button)
        {
            if(_gameLoopActive && exists("mouseDragged"))
                invoke("mouseDragged("+ofToString(x)+","+ofToString(y)+","+ofToString(button)+")");
        }
        void onMousePressed(int x, int y, int button)
        {
            if(_gameLoopActive && exists("mousePressed"))
                invoke("mousePressed("+ofToString(x)+","+ofToString(y)+","+ofToString(button)+")");
        }
        void onMouseReleased(int x, int y, int button)
        {
            if(_gameLoopActive && exists("mouseReleased"))
                invoke("mouseReleased("+ofToString(x)+","+ofToString(y)+","+ofToString(button)+")");
        }
        void onMouseScrolled(int x, int y, float scrollX, float scrollY)
        {
            if(_gameLoopActive && exists("mouseScrolled"))
                invoke("mouseScrolled("+ofToString(x)+","+ofToString(y)+","+ofToString(scrollX)+","+ofToString(scrollY)+")");
        }
        void onMouseEntered(int x, int y)
        {
            if(_gameLoopActive && exists("mouseEntered"))
                invoke("mouseEntered("+ofToString(x)+","+ofToString(y)+")");
        }
        void onMouseExited(int x, int y)
        {
            if(_gameLoopActive && exists("mouseExited"))
                invoke("mouseExited("+ofToString(x)+","+ofToString(y)+")");
        }
        void onWindowResized(int w, int h)
        {
            if(_gameLoopActive && exists("windowResized"))
                invoke("windowResized("+ofToString(w)+","+ofToString(h)+")");
        }
        void onDragEvent(ofDragInfo dragInfo){
            if(_gameLoopActive && exists("dragEvent")){
                ofJson files = ofJson::array();
                for(const auto& file : dragInfo.files)
                    files.push_back(ofPathToString(file));
                invoke("dragEvent("+ofToString(dragInfo.position.x)+","+ofToString(dragInfo.position.y)+","+files.dump(-1, ' ', false, ofJson::error_handler_t::replace)+")");
            }
        }
        void onMessage(ofMessage message){
            // Escape the text, because it becomes part of an expression.
            if(_gameLoopActive && exists("gotMessage"))
                invoke("gotMessage("+ofJson(message.message).dump(-1, ' ', false, ofJson::error_handler_t::replace)+")");
        }
        void onExit()
        {
            if(_gameLoopActive && exists("exit"))
                invoke("exit()");
        }



    // private:
        choc::javascript::Context _context;
        Registry _registry;
        std::atomic<bool> _replActive;
        bool _gameLoopActive;
        std::string _currentInput; // Stores the input from user until evaluation
        std::atomic<bool> _newInput; // Flag to indicate new input
        std::thread _inputThread; // Thread for reading console input
        std::vector<void*> _addonHandles;
    };
}
