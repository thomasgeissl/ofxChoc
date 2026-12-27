#include "webServer.h"
// https://github.com/yhirose/cpp-httplib
#include "../libs/httplib/httplib.h"

namespace ofxChoc
{
  struct WebServer::Implementation
  {
    httplib::Server server;
  };

  WebServer::WebServer() : _implementation(std::make_unique<Implementation>())
  {
    get("/hi", [](const Request &) { return Response{"Hello World!"}; });
  }

  WebServer::~WebServer()
  {
    stop();
    waitForThread();
  }

  void WebServer::get(const std::string &path, std::function<Response(const Request &)> callback)
  {
    _implementation->server.Get(path, [callback](const httplib::Request &request, httplib::Response &response) {
      Request copy{request.path, {}};
      for (const auto &[name, value] : request.params) copy.parameters[name] = value;
      const auto result = callback(copy);
      response.status = result.status;
      response.set_content(result.body, result.contentType);
    });
  }

  bool WebServer::setup(int port, std::string rootPath)
  {
    auto &server = _implementation->server;
    if (!server.set_mount_point("/", rootPath))
      ofLogWarning("ofxChoc::WebServer") << "Folder not found: " << rootPath;
    if (!server.bind_to_port("localhost", port))
    {
      ofLogError("ofxChoc::WebServer") << "Cannot use port " << port;
      return false;
    }
    startThread();
    // An immediate stop would otherwise be ignored before listening starts.
    server.wait_until_ready();
    return true;
  }

  void WebServer::threadedFunction()
  {
    _implementation->server.listen_after_bind();
  }

  void WebServer::stop()
  {
    _implementation->server.stop();
  }
}
