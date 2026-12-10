#!/usr/bin/env bash
# Studybench launcher for Linux/macOS — same job as start.bat.
#   ./start.sh              start + open browser
#   ./start.sh --no-browser server only
# First time on a fresh machine: chmod +x start.sh
cd "$(dirname "$0")" || exit 1

PY=""
for c in python3 python; do
  if command -v "$c" >/dev/null 2>&1; then PY="$c"; break; fi
done
if [ -z "$PY" ]; then
  echo "Python 3.10+ was not found on PATH. Install it (e.g. 'sudo apt install python3' or 'brew install python') and try again."
  exit 1
fi

ver="$("$PY" -c 'import sys; print("%d.%d" % sys.version_info[:2])' 2>/dev/null)"
major="${ver%%.*}"; minor="${ver##*.}"
if [ "$major" -lt 3 ] || { [ "$major" -eq 3 ] && [ "$minor" -lt 10 ]; }; then
  echo "Warning: Python $ver found — Studybench wants 3.10+. Continuing anyway."
fi

exec "$PY" server.py "$@"