#pragma once
#include "ofMain.h"
#include <functional>
#include <map>
#include <memory>
#include <string>

namespace ofxChoc
{
  /// Serves the files of a folder on localhost.
  ///
  /// The library behind it is only included in webServer.cpp, because its names clash with
  /// the macros of X11, which the webview includes on Linux.
  class WebServer : public ofThread
  {
  public:
    struct Request
    {
      std::string path;
      std::map<std::string, std::string> parameters; // from the address, such as ?name=value
    };
    struct Response
    {
      std::string body;
      std::string contentType = "text/plain";
      int status = 200;
    };

    WebServer();
    ~WebServer() override;

    /// Answers GET requests for a path. Call this before setup(). The callback runs in threads of the server.
    void get(const std::string &path, std::function<Response(const Request &)> callback);

    /// Returns false if the port cannot be used.
    bool setup(int port, std::string rootPath);
    void stop();

  private:
    void threadedFunction() override;

    struct Implementation;
    std::unique_ptr<Implementation> _implementation;
  };
}
