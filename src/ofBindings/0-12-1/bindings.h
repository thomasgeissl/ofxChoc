#pragma once

#include "./helpers.h"
#include "./generatedMath.h"
#include "./generatedGraphics.h"
#include "./application.h"
#include "./generatedUtils.h"
#include "./gl.h"
#include "./generated3dGraphics.h"
#include "./events.h"

inline void registerOfBindings(choc::javascript::Context &context)
{
    registerOfApplicationBindings(context);
    registerOfGlBindings(context);
    registerOfEventsBindings(context);

    context.run(R"(

of = {
    ...ofxChoc_application,
    ...ofxChoc_gl,
    ...ofxChoc_events,
};

    )");
    registerGeneratedUtils(context);
    registerGeneratedMath(context);
    registerGeneratedGraphics(context);
    registerGenerated3dGraphics(context);
}
