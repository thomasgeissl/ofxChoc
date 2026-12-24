#pragma once

#include "./helpers.h"
#include "./generatedMath.h"
#include "./generatedGraphics.h"
#include "./application.h"
#include "./utils.h"
#include "./gl.h"
#include "./generated3dGraphics.h"
#include "./events.h"

inline void registerOfBindings(choc::javascript::Context &context)
{
    registerOfApplicationBindings(context);
    registerOfUtilsBindings(context);
    registerOfGlBindings(context);
    registerOfEventsBindings(context);

    context.run(R"(

of = {
    ...ofxChoc_application,
    ...ofxChoc_utils,
    ...ofxChoc_gl,
    ...ofxChoc_events,
};

    )");
    registerGeneratedMath(context);
    registerGeneratedGraphics(context);
    registerGenerated3dGraphics(context);
}
