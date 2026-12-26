# Project-level build configuration for ofJsRuntime.
# Picked up automatically by oF's compile.project.mk.

# Export all symbols from the executable, so that chocons can use openFrameworks. Not needed on macOS.
ifdef MSYSTEM
	# Windows needs a library with the names of these symbols to build chocons.
	PROJECT_LDFLAGS = -Wl,--export-all-symbols,--out-implib,bin/libofJsRuntime.a
else
	PROJECT_LDFLAGS = -rdynamic
endif
