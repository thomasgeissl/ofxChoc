#pragma once

#include "ofMain.h"
#include "helpers.h"

inline void registerOfGlBindings(choc::javascript::Context &context)
{
    bindFn(context, "_ofxChoc_ofBindings_disableArbTex",        &ofDisableArbTex);
    bindFn(context, "_ofxChoc_ofBindings_enableArbTex",         &ofEnableArbTex);
    context.run(R"(
ofxChoc_gl = {
    disableArbTex: _ofxChoc_ofBindings_disableArbTex,
    enableArbTex: _ofxChoc_ofBindings_enableArbTex,
};
)");
}
