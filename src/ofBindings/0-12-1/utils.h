#pragma once

#include "ofMain.h"
#include "helpers.h"

inline void registerOfUtilsBindings(choc::javascript::Context &context)
{
    bindFn(context, "_ofxChoc_ofBindings_getElapsedTimeMicros", &ofGetElapsedTimeMicros);
    bindFn(context, "_ofxChoc_ofBindings_getElapsedTimeMillis", &ofGetElapsedTimeMillis);
    bindFn(context, "_ofxChoc_ofBindings_getElapsedTimef",      &ofGetElapsedTimef);
    bindFn(context, "_ofxChoc_ofBindings_getFrameNum",          &ofGetFrameNum);
    bindFn(context, "_ofxChoc_ofBindings_getHours",             &ofGetHours);
    bindFn(context, "_ofxChoc_ofBindings_getMinutes",           &ofGetMinutes);
    bindFn(context, "_ofxChoc_ofBindings_getMonth",             &ofGetMonth);
    bindFn(context, "_ofxChoc_ofBindings_getSeconds",           &ofGetSeconds);
    bindFn(context, "_ofxChoc_ofBindings_getUnixTime",          &ofGetUnixTime);
    bindFn(context, "_ofxChoc_ofBindings_getVersionInfo",       &ofGetVersionInfo);
    bindFn(context, "_ofxChoc_ofBindings_getVersionMajor",      &ofGetVersionMajor);
    bindFn(context, "_ofxChoc_ofBindings_getVersionMinor",      &ofGetVersionMinor);
    bindFn(context, "_ofxChoc_ofBindings_getVersionPatch",      &ofGetVersionPatch);

    // ofGetEnv and ofGetTimestampString take a string arg — still use bindFn
    bindFn(context, "_ofxChoc_ofBindings_getEnv",               &ofGetEnv);
    // ofGetTimestampString is overloaded — pick the single-string-arg variant
    bindFn(context, "_ofxChoc_ofBindings_getTimestampString",
           static_cast<std::string(*)(const std::string&)>(&ofGetTimestampString));

    try {
        context.run(R"(
ofxChoc_utils = {
    getElapsedTimeMicros: function()               { return _ofxChoc_ofBindings_getElapsedTimeMicros() },
    getElapsedTimeMillis: function()               { return _ofxChoc_ofBindings_getElapsedTimeMillis() },
    getElapsedTimef:      function()               { return _ofxChoc_ofBindings_getElapsedTimef() },
    getEnv:               function(varName)        { return _ofxChoc_ofBindings_getEnv(varName) },
    getFrameNum:          function()               { return _ofxChoc_ofBindings_getFrameNum() },
    getHours:             function()               { return _ofxChoc_ofBindings_getHours() },
    getMinutes:           function()               { return _ofxChoc_ofBindings_getMinutes() },
    getMonth:             function()               { return _ofxChoc_ofBindings_getMonth() },
    getSeconds:           function()               { return _ofxChoc_ofBindings_getSeconds() },
    getUnixTime:          function()               { return _ofxChoc_ofBindings_getUnixTime() },
    getVersionInfo:       function()               { return _ofxChoc_ofBindings_getVersionInfo() },
    getVersionMajor:      function()               { return _ofxChoc_ofBindings_getVersionMajor() },
    getVersionMinor:      function()               { return _ofxChoc_ofBindings_getVersionMinor() },
    getVersionPatch:      function()               { return _ofxChoc_ofBindings_getVersionPatch() },
    getTimestampString:   function(fmt="")         { return _ofxChoc_ofBindings_getTimestampString(fmt) },
};
)");
    } catch(choc::javascript::Error &e) {
        ofLogError() << e.what();
    }
}
