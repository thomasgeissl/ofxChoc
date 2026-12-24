#pragma once
#include "ofMain.h"
#include "../libs/httplib/httplib.h"
// https://github.com/yhirose/cpp-httplib
using namespace httplib;
namespace ofxChoc
{
  class WebServer : public ofThread
  {
  public:
    ~WebServer() override
    {
      stop();
      waitForThread();
    }

    void setup(int port, std::string rootPath)
    {
      _port = port;
      _server.Get("/hi", [](const Request &req, Response &res)
                  { res.set_content("Hello World!", "text/plain"); });

      auto ret = _server.set_mount_point("/", rootPath);
      if (!ret)
      {
        // The specified base directory doesn't exist...
      }

      startThread();
      // An immediate stop would otherwise be ignored before listen() starts.
      _server.wait_until_ready();
    }

    void threadedFunction() override
    {
      _server.listen("localhost", _port);
    }

    void stop()
    {
      _server.stop();
    }

    httplib::Server _server;
    int _port;
  };
}