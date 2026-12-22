#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1; then
  printf 'Python 3 is needed for the local loopback web server.\n'
  exit 1
fi
port=8765
echo "Starting BallZ Sensor Studio at http://localhost:${port}/#studio"
python3 -m http.server "$port" --bind 127.0.0.1 --directory dist &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
if ! kill -0 "$server" 2>/dev/null; then
  echo "The local server could not start; check whether port $port is already in use."
  exit 1
fi
if command -v open >/dev/null 2>&1; then
  open -a "Google Chrome" "http://localhost:${port}/#studio" || echo "Open the URL in Chrome manually."
fi
echo "Keep this Terminal open during testing. Press Ctrl+C when finished."
wait "$server"
