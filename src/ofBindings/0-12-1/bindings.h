#pragma once

#include "./helpers.h"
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

inline void registerOfBindings(choc::javascript::Context &context)
{
    context.run("of = {};");
    registerGeneratedEvents(context);
    registerGeneratedAppRunner(context);
    registerGeneratedUtils(context);
    registerGeneratedMath(context);
    registerGeneratedGraphics(context);
    registerGenerated3dGraphics(context);
    registerGeneratedTextureSettings(context);
    registerGeneratedLighting(context);
    registerGeneratedFiles(context);
    registerGeneratedFilePath(context);
}
