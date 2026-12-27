#include "ofMain.h"
#include "containers/choc_ArgumentList.h"
#include "ofApp.h"
#include "project.h"

int main(int argc, const char **argv)
{
    int result;
    if (project::run(argc, argv, result)) return result;

    auto width = 2014;
    auto height = 768;
    auto watch = false;
    auto gameLoopActive = true;
    choc::ArgumentList args (argc, argv);

    // Resolve file path BEFORE ofSetupOpenGL, which changes cwd to the app bundle on macOS
    std::filesystem::path filePath;
    if(args.contains("--file")){
        filePath = std::filesystem::absolute(args.getExistingFile("--file", false));
    } else if(args.contains("-f")){
        filePath = std::filesystem::absolute(args.getExistingFile("-f", false));
    }

    if(args.contains("--watch")){
        watch = true;
    }

    const auto reloadModules = args.contains("--reload");

    ofGLWindowSettings glSettings;
    glSettings.setGLVersion(3, 2);
    glSettings.setSize(width, height);
    ofCreateWindow(glSettings);

    if(!filePath.empty()){
        auto app = new ofApp(filePath, gameLoopActive, watch);
        if(reloadModules) app->_jsRuntime.reloadWebModules();
        return ofRunApp(app);
    } else {
        return ofRunApp(new ofApp());
    }
}
