#pragma once
#include "choc_javascript.h"
#include <memory>
#include <stdexcept>
#include <string>
#include <unordered_map>

namespace ofxChoc
{
    /// The C++ objects behind a JavaScript class of a chocon. The first argument of each function is the id.
    template <typename T>
    struct ChoconStore {
        const char* name;
        std::unordered_map<int, std::unique_ptr<T>> items;
        int nextId = 0;

        int add()
        {
            items[nextId] = std::make_unique<T>();
            return nextId++;
        }

        T& get(choc::javascript::ArgumentList args)
        {
            auto it = items.find(args.get<int>(0, -1));
            if (it == items.end()) throw std::runtime_error(std::string(name) + " was destroyed");
            return *it->second;
        }
    };
}
