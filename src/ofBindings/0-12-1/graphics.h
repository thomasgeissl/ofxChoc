#pragma once

#include "ofMain.h"
#include "helpers.h"

inline void registerOfGraphicsBindings(choc::javascript::Context &context)
{
    // ofDrawBox: (size) or (x,y,z,size) or (x,y,z,w,h,d)
    context.registerFunction("_ofxChoc_ofBindings_drawBox",
        [](choc::javascript::ArgumentList args) -> choc::value::Value
        {
            if (args.size() == 1)
                ofDrawBox(fromJS<float>(args[0]));
            else if (args.size() == 4)
                ofDrawBox(fromJS<float>(args[0]), fromJS<float>(args[1]),
                          fromJS<float>(args[2]), fromJS<float>(args[3]));
            else if (args.size() == 6)
                ofDrawBox(fromJS<float>(args[0]), fromJS<float>(args[1]), fromJS<float>(args[2]),
                          fromJS<float>(args[3]), fromJS<float>(args[4]), fromJS<float>(args[5]));
            return {};
        });

    // ofDrawSphere
    context.registerFunction("_ofxChoc_ofBindings_drawSphere",
        [](choc::javascript::ArgumentList args) -> choc::value::Value
        {
            if (args.size() == 1)
                ofDrawSphere(fromJS<float>(args[0]));
            else if (args.size() == 4)
                ofDrawSphere(fromJS<float>(args[0]), fromJS<float>(args[1]),
                             fromJS<float>(args[2]), fromJS<float>(args[3]));
            return {};
        });

    context.run(R"(
ofxChoc_graphics = {
    drawBox: _ofxChoc_ofBindings_drawBox,
    drawSphere: _ofxChoc_ofBindings_drawSphere,
};
)");
}
