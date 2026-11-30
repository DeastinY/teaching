#!/usr/bin/env bash
# Serve the deck locally as a real presentation.
#
# No build step: index.html reads project/deck.json and the slide files at run
# time, so editing a slide and reloading is enough. It does need to be served
# over http — opening index.html from disk will not work, because the browser
# blocks the fetches.
#
#   ./present.sh        serve on port 3131
#   ./present.sh 8080   ...on another port
set -euo pipefail

cd "$(dirname "$0")"
PORT=${1:-3131}

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is already in use by:"
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN | sed 1d | awk '{print "    " $1 " (pid " $2 ")"}'
  echo
  echo "Stop that process, or run on another port:  ./present.sh 8080"
  exit 1
fi

echo "Presenting at http://localhost:$PORT/   (? for keys, P for the presenter view)"
echo "Ctrl-C to stop."

# Serve with caching switched off. python3 -m http.server sends no
# Cache-Control, so the browser falls back to heuristic freshness and happily
# keeps an old present.js or deck.css after you have edited it — which looks
# exactly like a change that did not work.
exec python3 -c '
import sys, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()
    def log_message(self, fmt, *args):
        pass

port = int(sys.argv[1])
ThreadingHTTPServer(("", port), NoCache).serve_forever()
' "$PORT"
