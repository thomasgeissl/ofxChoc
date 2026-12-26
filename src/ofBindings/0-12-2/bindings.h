#pragma once

#include "./helpers.h"
#include "./directCalls.h"
#include "./generatedMath.h"
#include "./generatedGraphics.h"
#include "./generatedAppRunner.h"
#include "./generatedUtils.h"
#include "./generatedTextureSettings.h"
#include "./generated3dGraphics.h"
#include "./generatedEvents.h"
#include "./generatedLighting.h"
#include "./generatedFiles.h"
#include "./generatedFilePath.h"

inline void registerOfBindings(choc::javascript::Context &context, ofxChocDirect::Engine &engine)
{
    context.run("of = {};");
    registerGeneratedEvents(context, engine);
    registerGeneratedAppRunner(context, engine);
    registerGeneratedUtils(context, engine);
    registerGeneratedMath(context, engine);
    registerGeneratedGraphics(context, engine);
    registerGenerated3dGraphics(context, engine);
    registerGeneratedTextureSettings(context, engine);
    registerGeneratedLighting(context, engine);
    registerGeneratedFiles(context);
    registerGeneratedFilePath(context);
}
