#!/usr/bin/env python3
"""serve.py: serve the stub on 127.0.0.1 with the CORS headers the brain's app lane sends for an app's own
files (an app frame has origin "null"). Created 2026-11-23 (FINANCE-BOARD-1).
    python3 tests/stub/serve.py OUT_DIR PORT"""
import functools, http.server, sys


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        o = self.headers.get("Origin")
        if o:
            self.send_header("Access-Control-Allow-Origin", o)
            self.send_header("Access-Control-Allow-Credentials", "true")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[2])), functools.partial(H, directory=sys.argv[1])).serve_forever()
