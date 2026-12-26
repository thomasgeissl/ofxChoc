#pragma once
#include "ofMain.h"
#include "helpers.h"
#include <chrono>
#include <cmath>
#include <functional>
#include <map>
#include <optional>
#include <vector>

// setTimeout(), setInterval() and of.sleep(). The timers of CHOC need its own message loop.
namespace ofxChocTimers {

struct Timers {
    std::function<void(int id)> fire;

    double elapsed() const { return now() - start; }

    /// Times are in milliseconds. A negative interval means that the timer runs once.
    int add(double delay, double interval) {
        if (!listener) listener.emplace(ofEvents().update.newListener([this](ofEventArgs&) { update(); }));
        timers[++last] = { now() + delay, interval };
        return last;
    }
    void remove(int id) { timers.erase(id); }
    void clear() { timers.clear(); }

private:
    struct Timer { double due, interval; };
    std::map<int, Timer> timers;
    std::optional<ofEventListener> listener;
    int last = 0;
    const double start = now();

    // Continues if the sketch resets or fixes the time of openFrameworks.
    static double now() {
        return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count();
    }

    void update() {
        const double time = now();
        std::vector<std::pair<double, int>> due;
        for (const auto& entry : timers)
            if (entry.second.due <= time) due.emplace_back(entry.second.due, entry.first);
        std::sort(due.begin(), due.end());

        // Timers that these start wait for the next frame.
        for (const auto& item : due) {
            const auto found = timers.find(item.second);
            if (found == timers.end()) continue; // removed by another one
            auto& timer = found->second;
            if (timer.interval < 0) timers.erase(found);
            else {
                // Keeps the rhythm, but leaves out what a slow frame has missed.
                timer.due += timer.interval;
                if (timer.due <= time) timer.due = timer.interval > 0 ? time + timer.interval - std::fmod(time - timer.due, timer.interval) : time;
            }
            if (fire) fire(item.second);
        }
    }
};

inline void bind(choc::javascript::Context& ctx, Timers& timers) {
    ctx.registerFunction("_ofTimers_add", [&timers](choc::javascript::ArgumentList v) -> choc::value::Value {
        return toJS(timers.add(fromJS<double>(v[0]), fromJS<double>(v[1])));
    });
    ctx.registerFunction("_ofTimers_remove", [&timers](choc::javascript::ArgumentList v) -> choc::value::Value {
        timers.remove(fromJS<int>(v[0]));
        return {};
    });
    ctx.registerFunction("_ofTimers_elapsed", [&timers](choc::javascript::ArgumentList) -> choc::value::Value {
        return toJS(timers.elapsed());
    });
    ctx.run(R"timers((() => {
const callbacks = new Map();
const time = (name, ms) => {
    if (!Number.isFinite(ms)) throw new TypeError(`Invalid arguments for ${name}`);
    return Math.max(0, ms);
};
const start = (name, repeat, callback, ms = 0, args = []) => {
    if (typeof callback !== "function") throw new TypeError(`Invalid arguments for ${name}`);
    const delay = time(name, ms);
    const id = _ofTimers_add(delay, repeat ? delay : -1);
    callbacks.set(id, () => {
        if (!repeat) callbacks.delete(id);
        callback(...args);
    });
    return id;
};
const stop = id => {
    // Like in browsers, other values are ignored.
    if (callbacks.delete(id)) _ofTimers_remove(id);
};
globalThis._ofTimers_fire = id => { callbacks.get(id)(); };
globalThis.setTimeout = (callback, ms, ...args) => start("setTimeout", false, callback, ms, args);
globalThis.setInterval = (callback, ms, ...args) => start("setInterval", true, callback, ms, args);
globalThis.clearTimeout = stop;
globalThis.clearInterval = stop;
// Used by many packages
globalThis.performance = { now: () => _ofTimers_elapsed() };
globalThis.queueMicrotask = callback => {
    if (typeof callback !== "function") throw new TypeError("Invalid arguments for queueMicrotask");
    Promise.resolve().then(() => callback());
};
of.sleep = ms => {
    const delay = time("of.sleep", ms);
    return new Promise(resolve => { start("of.sleep", false, () => resolve(), delay); });
};
})())timers");
}

} // namespace ofxChocTimers
