#pragma once
#include "ofConstants.h"

// Chocons include this header and contain OFXCHOC_CHOCON once. They share C++ objects with the
// runtime, so the runtime refuses those that were built for another version.
//
// Increase the first number when the functions between chocons and the runtime change.
#define OFXCHOC_TEXT_(x) #x
#define OFXCHOC_TEXT(x) OFXCHOC_TEXT_(x)
#define OFXCHOC_CHOCON_VERSION "1 for openFrameworks " OFXCHOC_TEXT(OF_VERSION_MAJOR) "." OFXCHOC_TEXT(OF_VERSION_MINOR) \
    "." OFXCHOC_TEXT(OF_VERSION_PATCH) OF_VERSION_PRE_RELEASE

#define OFXCHOC_CHOCON extern "C" const char* ofxChoc_choconVersion() { return OFXCHOC_CHOCON_VERSION; }
