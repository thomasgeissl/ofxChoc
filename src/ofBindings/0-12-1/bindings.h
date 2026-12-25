#pragma once

#include "./helpers.h"
#include "./generatedMath.h"
#include "./generatedGraphics.h"
#include "./generatedAppRunner.h"
#include "./generatedUtils.h"
#include "./generatedTextureSettings.h"
#include "./generated3dGraphics.h"
#include "./events.h"

inline void registerOfBindings(choc::javascript::Context &context)
{
    registerOfEventsBindings(context);

    context.run(R"(

of = {
    ...ofxChoc_events,
};

    )");
    registerGeneratedAppRunner(context);
    registerGeneratedUtils(context);
    registerGeneratedMath(context);
    registerGeneratedGraphics(context);
    registerGenerated3dGraphics(context);
    registerGeneratedTextureSettings(context);
}
