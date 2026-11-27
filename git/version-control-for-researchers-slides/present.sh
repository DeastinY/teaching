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

echo "Presenting at http://localhost:$PORT/   (? for keys, Ctrl-C to stop)"
python3 -m http.server "$PORT"
