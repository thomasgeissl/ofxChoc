#pragma once
#include "ofConstants.h"
#include <filesystem>
#include <string>
#include <utility>
#if defined(TARGET_WIN32)
#include <windows.h>
#else
#include <dlfcn.h>
#endif

namespace ofxChoc
{
    /// A library that is loaded while the app runs, and unloaded with this object.
    class SharedLibrary
    {
    public:
        SharedLibrary() = default;
        SharedLibrary(SharedLibrary&& other) noexcept : _handle(std::exchange(other._handle, nullptr)) {}
        SharedLibrary& operator=(SharedLibrary&& other) noexcept
        {
            std::swap(_handle, other._handle);
            return *this;
        }

        ~SharedLibrary()
        {
            if (!_handle) return;
#if defined(TARGET_WIN32)
            FreeLibrary(static_cast<HMODULE>(_handle));
#else
            dlclose(_handle);
#endif
        }

        static const char* extension()
        {
#if defined(TARGET_WIN32)
            return ".dll";
#elif defined(TARGET_OSX)
            return ".dylib";
#else
            return ".so";
#endif
        }

        /// Returns an empty string, or why it failed.
        std::string load(const std::filesystem::path& file)
        {
#if defined(TARGET_WIN32)
            // Report missing libraries here instead of in a dialog of Windows.
            DWORD mode = 0;
            SetThreadErrorMode(SEM_FAILCRITICALERRORS, &mode);
            // This flag also finds other libraries next to the file.
            _handle = LoadLibraryExW(std::filesystem::absolute(file).c_str(), nullptr, LOAD_WITH_ALTERED_SEARCH_PATH);
            const auto error = GetLastError();
            SetThreadErrorMode(mode, nullptr);
            if (_handle) return "";
            char text[512] = "";
            auto size = FormatMessageA(FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS, nullptr, error, 0, text, sizeof(text), nullptr);
            while (size && static_cast<unsigned char>(text[size - 1]) <= ' ') --size;
            return std::string(text, size) + " (Windows error " + std::to_string(error) + ")";
#else
            // Without RTLD_NOW, missing functions would end the app when the sketch calls them.
            _handle = dlopen(file.c_str(), RTLD_NOW | RTLD_LOCAL);
            if (_handle) return "";
            const char* reason = dlerror();
            return reason ? reason : "unknown error";
#endif
        }

        /// Sets the function to null if the library does not have it.
        template <typename Function>
        void find(Function*& function, const char* name) const
        {
#if defined(TARGET_WIN32)
            function = reinterpret_cast<Function*>(reinterpret_cast<void*>(GetProcAddress(static_cast<HMODULE>(_handle), name)));
#else
            function = reinterpret_cast<Function*>(dlsym(_handle, name));
#endif
        }

    private:
        void* _handle = nullptr;
    };
}
