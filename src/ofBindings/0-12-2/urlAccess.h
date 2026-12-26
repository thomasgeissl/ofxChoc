#pragma once
#include "ofMain.h"
#include "fileAccess.h"
#include "helpers.h"
#include "registry.h"
#include <atomic>
#include <condition_variable>
#include <deque>
#include <map>
#include <mutex>
#include <optional>
#include <thread>

// HTTP requests for scripts. The native loader repeats failed requests forever and handles only
// one at a time, see "HTTP requests" in tools/bindings/README.md.
namespace ofxChocUrls {

using JsValue = choc::value::Value;

struct Job {
    ofHttpRequest request;
    ofxChocFiles::fs::path target; // empty if the response is not saved
    std::shared_ptr<ofBuffer> data = std::make_shared<ofBuffer>();
    int status = -1;
    std::string error;
    std::atomic<float> progress { 0 };
    std::atomic<bool> cancelled { false };
    float reported = 0;
};
using JobPointer = std::shared_ptr<Job>;

/// Fails with status -1 if there is no response. Runs on any thread.
inline void perform(Job& job) {
    // Never destroyed, because threads may still use it when the application closes.
    static auto& loader = *new ofURLFileLoader;
    auto response = loader.handleRequest(job.request);
    job.status = response.status;
    job.error = response.error;
    *job.data = std::move(response.data);
    const bool ok = job.status >= 200 && job.status < 300;
    if (!ok && job.error.empty()) job.error = "HTTP status " + ofToString(job.status);
    if (job.target.empty()) return;

    // An error page or a part of a file must not replace an existing file.
    if (ok && !job.cancelled) {
        auto part = job.target;
        part += "." + ofToString(job.request.getId()) + ".part";
        std::error_code error;
        bool written = ofxChocFiles::createEnclosingDirectory(job.target, false);
        if (written) {
            ofxChocFiles::File file;
            written = file.openFromCWD(part, ofFile::WriteOnly) && file.write(*job.data);
        }
        if (written) ofxChocFiles::fs::rename(part, job.target, error);
        if (!written || error) {
            job.error = "Cannot write file";
            ofxChocFiles::fs::remove(part, error);
        }
    }
    job.data->clear();
}

/// Requests that wait for a thread or for update(). The threads keep it alive.
struct Queue {
    std::mutex mutex;
    std::condition_variable idle;
    std::deque<JobPointer> waiting, finished;
    int threads = 0;

    static void add(const std::shared_ptr<Queue>& queue, JobPointer job) {
        std::lock_guard<std::mutex> lock(queue->mutex);
        queue->waiting.push_back(std::move(job));
        if (queue->threads >= 6) return;
        std::thread([queue] { queue->run(); }).detach();
        ++queue->threads;
    }

private:
    void run() {
        std::unique_lock<std::mutex> lock(mutex);
        while (!waiting.empty()) {
            auto job = std::move(waiting.front());
            waiting.pop_front();
            lock.unlock();
            try {
                perform(*job);
            } catch (const std::exception& e) {
                job->status = -1;
                job->error = e.what();
            }
            lock.lock();
            finished.push_back(std::move(job));
        }
        --threads;
        idle.notify_all();
    }
};

struct Loader {
    ObjectStore<ofBuffer>& buffers;
    std::function<void(int id)> respond;
    std::function<void(int id, float progress)> report;

    explicit Loader(ObjectStore<ofBuffer>& b) : buffers(b) {}
    Loader(const Loader&) = delete;
    ~Loader() {
        clear();
        // Transfers cannot be stopped. Do not wait for slow servers when the application closes.
        std::unique_lock<std::mutex> lock(queue->mutex);
        queue->idle.wait_for(lock, std::chrono::milliseconds(500), [this] { return queue->threads == 0; });
    }

    int start(JobPointer job, bool withProgress) {
        if (!listener) listener.emplace(ofEvents().update.newListener([this](ofEventArgs&) { update(); }));
        const int id = job->request.getId();
        if (withProgress) {
            // The request belongs to the job.
            auto* target = job.get();
            job->request.progressCallback = [target](const ofHttpRequest&, float progress) { target->progress = progress; };
        }
        jobs[id] = job;
        Queue::add(queue, std::move(job));
        return id;
    }

    void remove(int id) {
        const auto found = jobs.find(id);
        if (found == jobs.end()) return;
        const auto job = found->second;
        jobs.erase(found);
        job->cancelled = true;
        std::lock_guard<std::mutex> lock(queue->mutex);
        auto& waiting = queue->waiting;
        waiting.erase(std::remove(waiting.begin(), waiting.end(), job), waiting.end());
    }

    void clear() {
        while (!jobs.empty()) remove(jobs.begin()->first);
        std::lock_guard<std::mutex> lock(queue->mutex);
        queue->finished.clear();
    }

    /// Gives a response to JavaScript.
    JsValue take(int id) {
        const auto found = jobs.find(id);
        if (found == jobs.end()) return {};
        const auto job = found->second;
        jobs.erase(found);
        return describe(*job);
    }

    JsValue describe(const Job& job) {
        return choc::value::createObject("", "id", job.request.getId(), "status", job.status, "error", job.error,
                                         "buffer", buffers.add(job.data));
    }

private:
    std::shared_ptr<Queue> queue = std::make_shared<Queue>();
    std::map<int, JobPointer> jobs; // main thread only
    std::optional<ofEventListener> listener;

    void update() {
        std::deque<JobPointer> finished;
        {
            std::lock_guard<std::mutex> lock(queue->mutex);
            finished.swap(queue->finished);
        }
        // Callbacks may add or remove requests.
        std::vector<JobPointer> all;
        for (const auto& entry : jobs) all.push_back(entry.second);
        for (const auto& job : all) {
            const float progress = job->progress;
            if (progress == job->reported || job->cancelled) continue;
            job->reported = progress;
            if (report) report(job->request.getId(), progress);
        }
        for (const auto& job : finished)
            if (!job->cancelled && respond) respond(job->request.getId());
    }
};

inline void bind(choc::javascript::Context& ctx, Loader& loader) {
    // url, method, body buffer or -1, content type, seconds, header only, path or "", names and values of headers...
    const auto read = [&loader](choc::javascript::ArgumentList v) {
        auto job = std::make_shared<Job>();
        auto& request = job->request;
        request.url = request.name = fromJS<std::string>(v[0]);
        request.close = true; // not set by the native constructor
        request.verbose = false;
        request.method = fromJS<std::string>(v[1]) == "POST" ? ofHttpRequest::POST : ofHttpRequest::GET;
        if (auto* body = loader.buffers.get(int(numVal(v[2], -1)))) request.body.assign(body->getData(), size_t(body->size()));
        request.contentType = fromJS<std::string>(v[3]);
        request.timeoutSeconds = fromJS<size_t>(v[4]);
        request.headerOnly = fromJS<bool>(v[5]);
        const auto path = fromJS<std::string>(v[6]);
        if (!path.empty()) job->target = ofxChocFiles::resolve(path);
        if (!job->target.empty() && (!job->target.has_filename() || ofxChocFiles::fs::is_directory(job->target)))
            throw std::invalid_argument("The path is a folder");
        for (uint32_t i = 0; i + 1 < v[7]->size(); i += 2)
            request.headers[std::string((*v[7])[i].getString())] = std::string((*v[7])[i + 1].getString());
        return job;
    };
    ctx.registerFunction("_ofURL_load", [read, &loader](choc::javascript::ArgumentList v) -> JsValue {
        const auto job = read(v);
        perform(*job);
        return loader.describe(*job);
    });
    ctx.registerFunction("_ofURL_start", [read, &loader](choc::javascript::ArgumentList v) -> JsValue {
        return toJS(loader.start(read(v), fromJS<bool>(v[8])));
    });
    ctx.registerFunction("_ofURL_take", [&loader](choc::javascript::ArgumentList v) -> JsValue { return loader.take(int(numVal(v[0], -1))); });
    ctx.registerFunction("_ofURL_remove", [&loader](choc::javascript::ArgumentList v) -> JsValue {
        loader.remove(int(numVal(v[0], -1)));
        return {};
    });
    ctx.registerFunction("_ofURL_clear", [&loader](choc::javascript::ArgumentList) -> JsValue {
        loader.clear();
        return {};
    });
    ctx.registerFunction("_ofURL_newBuffer", [&loader](choc::javascript::ArgumentList v) -> JsValue {
        auto buffer = std::make_shared<ofBuffer>();
        buffer->allocate(fromJS<size_t>(v[0]));
        return toJS(loader.buffers.add(std::move(buffer)));
    });
    ctx.registerFunction("_ofURL_releaseBuffer", [&loader](choc::javascript::ArgumentList v) -> JsValue {
        loader.buffers.remove(int(numVal(v[0], -1)));
        return {};
    });
}

} // namespace ofxChocUrls
