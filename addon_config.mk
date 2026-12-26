meta:
	ADDON_NAME = ofxChoc
	ADDON_DESCRIPTION = ofxAddon including the choc library by Julian Storer/tracktion
	ADDON_AUTHOR = Thomas Geissl
	ADDON_TAGS = "some useful utilities, e.g. a webview class"
	ADDON_URL = https://github.com/thomasgeissl/ofxChoc

common:
	ADDON_SOURCES_EXCLUDE = libs/choc/audio/io/rtaudio/%

osx:
	ADDON_FRAMEWORKS = WebKit

linux:
	ADDON_PKG_CONFIG_LIBRARIES = gtk+-3.0 webkit2gtk-4.1 x11
	# GCC cannot compile Objective-C++ without an extra package
	ADDON_SOURCES_EXCLUDE += src/webViewMac.mm

linux64:
	# CMake reads literal package names. Make can also detect WebKitGTK 4.0.
	ADDON_PKG_CONFIG_LIBRARIES = gtk+-3.0 webkit2gtk-4.1 x11
	# GCC cannot compile Objective-C++ without an extra package
	ADDON_SOURCES_EXCLUDE += src/webViewMac.mm
	choc_packages = ADDON_PKG_CONFIG_LIBRARIES
	$(choc_packages) = gtk+-3.0 x11 $(shell pkg-config --exists webkit2gtk-4.1 && echo webkit2gtk-4.1 || echo webkit2gtk-4.0)

msys2:
	# openFrameworks 0.12.2 uses C++17 here, the bindings need C++20
	ADDON_CFLAGS = -std=gnu++20
	ADDON_SOURCES_EXCLUDE += src/webViewMac.mm
