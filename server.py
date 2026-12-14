"""
server.py — Studybench local server.

Serves the web app (index.html) and a small JSON API over the data/ folder
that lives next to this file, so the whole install is portable: copy the
folder to any drive and everything (app, data, MCP server) travels with it.

  python server.py               -> http://localhost:8765  (opens browser)
  python server.py --no-browser  -> server only
  python server.py --host 0.0.0.0 -> opt-in LAN exposure (loopback is the
                                     default; the API carries no auth)

API:
  GET    /api/state                    -> {library, tests, flashcards}
  GET    /api/<col>[/<id>]             -> collection or single item
  POST   /api/<col>                    -> append item, returns full collection
  PATCH  /api/<col>/<id>               -> merge fields, returns full collection
  DELETE /api/<col>/<id>               -> returns full collection
  where <col> is library | tests | flashcards

Media (photos of study material):
  POST   /api/media                    -> {name, data:<base64 or dataURL>} saves to data/media/, returns {name, url}
  DELETE /api/media/<name>             -> delete a stored photo
  Photos are served statically at /data/media/<name>.
"""

import base64
import json
import os
import re
import sys
import threading
import webbrowser
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
PORT = 8765
COLS = ("library", "tests", "flashcards")
_lock = threading.Lock()
ROOT_REAL = os.path.realpath(ROOT)
# 30 MB image -> ~40 MB base64 -> JSON envelope; anything larger is refused
# before the body is read into memory.
BODY_MAX = 44 * 1024 * 1024

SAMPLE_LIBRARY = [{
    "id": 1,
    "title": "Sample — Quadratics, Complex Numbers & Rational Expressions",
    "material": (
        "SAMPLE KNOWLEDGE CARD\n\n"
        "Topics covered: graphing parabolas in vertex form y = a(x-h)^2 + k, vertex and axis of\n"
        "symmetry, transformations, solving quadratics by factoring / square roots / completing\n"
        "the square / the quadratic formula, complex arithmetic and i powers, polynomial\n"
        "factoring (GCF, grouping, difference of squares, cubes), rational expressions and\n"
        "radical expressions.\n\n"
        "This is a starter card so the platform isn't empty — open it and hit Quick Test to\n"
        "generate a practice test right here, or delete it once you've added your own material."
    ),
    "topics": ["graphing", "transformations", "solving quadratics", "quadratic formula",
               "complex numbers", "polynomial factoring", "rational expressions", "radicals"],
    "source": "sample",
    "archived": False,
    "createdAt": "2026-12-08T00:00:00+00:00",
}]


def ensure_data():
    """First run on a fresh clone: seed data/ from the bundled seeds/ demo set
    (sample knowledge card, Semester 1 practice exam, Quadratics & Complex
    Numbers deck) so the full UX is explorable before any MCP setup."""
    DATA.mkdir(exist_ok=True)
    seeds = ROOT / "seeds"
    for name in COLS:
        f = DATA / f"{name}.json"
        if f.exists():
            continue
        s = seeds / f"{name}.json"
        if s.exists():
            f.write_text(s.read_text(encoding="utf-8"), encoding="utf-8")
        else:
            seed = SAMPLE_LIBRARY if name == "library" else []
            f.write_text(json.dumps(seed, indent=2, ensure_ascii=False), encoding="utf-8")


def load(name):
    with _lock:
        return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def save(name, items):
    with _lock:
        tmp = DATA / f"{name}.json.tmp"
        tmp.write_text(json.dumps(items, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp.replace(DATA / f"{name}.json")


def next_id(items):
    return max((i.get("id", 0) for i in items), default=0) + 1


def ai_seen():
    """Timestamp of the last MCP tool call, if the platform has been driven
    by an AI agent (heartbeat written by math_platform_mcp.py)."""
    try:
        return json.loads((DATA / ".ai_seen.json").read_text(encoding="utf-8")).get("seen")
    except Exception:
        return None


COL_RE = re.compile(r"^/api/(library|tests|flashcards)(?:/(\d+))?$")
MEDIA_RE = re.compile(r"^/api/media(?:/([^/]+))?$")
MEDIA_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MEDIA_MAX = 30 * 1024 * 1024


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass  # keep the console quiet

    def end_headers(self):
        # Last-Modified alone leaves index.html to heuristic browser caching
        # for days: a restarted server still paints the old shell and its old
        # ?v= assets. no-cache forces a revalidation on every navigation.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _json(self, obj, code=200):
        """Returns True so _route can signal "handled" — without it every API
        GET also fell through to static serving (traceback storm per request)."""
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        return True

    def _body(self):
        """JSON request body, or None when oversized / not parseable —
        refused before rfile.read() so a huge Content-Length can't
        allocate the machine."""
        n = int(self.headers.get("Content-Length") or 0)
        if n > BODY_MAX:
            return None
        raw = self.rfile.read(n) if n else b"{}"
        try:
            return json.loads(raw.decode("utf-8") or b"{}")
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None

    def _route(self, method):
        path = self.path.split("?")[0]
        if path == "/api/state" and method == "GET":
            return self._json({**{col: load(col) for col in COLS}, "aiSeen": ai_seen(),
                               "install": {"dir": str(ROOT),
                                           "mcp": str(ROOT / "math_platform_mcp.py")}})
        mm = MEDIA_RE.match(path)
        if mm:
            return self._media(method, mm.group(1))
        m = COL_RE.match(path)
        if not m:
            return None
        col, item_id = m.group(1), m.group(2)
        items = load(col)
        if method == "POST":
            if item_id:
                return self._json({"error": "id not allowed on collection POST"}, 400)
            body = self._body()
            if not isinstance(body, dict):
                return self._json({"error": "body must be an object"}, 400)
            body.setdefault("id", next_id(items))
            body.setdefault("createdAt", datetime.now(timezone.utc).isoformat(timespec="seconds"))
            items.append(body)
            save(col, items)
            return self._json(items)
        if item_id is None:
            if method == "GET":
                return self._json(items)
            return self._json({"error": "id required"}, 400)
        target = next((i for i in items if i.get("id") == int(item_id)), None)
        if target is None:
            return self._json({"error": f"no {col[:-1]} with id {item_id}"}, 404)
        if method == "GET":
            return self._json(target)
        if method == "PATCH":
            body = self._body()
            if not isinstance(body, dict):
                return self._json({"error": "body must be an object"}, 400)
            body.pop("id", None)
            target.update(body)
            save(col, items)
            return self._json(items)
        if method == "DELETE":
            items = [i for i in items if i.get("id") != target["id"]]
            save(col, items)
            return self._json(items)
        return self._json({"error": "bad method"}, 405)

    def _media(self, method, name):
        media = DATA / "media"
        if method == "POST" and name is None:
            body = self._body()
            if not isinstance(body, dict):
                return self._json({"error": "body must be an object"}, 400)
            raw = str(body.get("data") or "")
            if raw.startswith("data:") and "," in raw:
                raw = raw.split(",", 1)[1]
            try:
                blob = base64.b64decode(raw, validate=True)
            except Exception:
                return self._json({"error": "data is not valid base64"}, 400)
            if not blob:
                return self._json({"error": "empty image"}, 400)
            if len(blob) > MEDIA_MAX:
                return self._json({"error": "image larger than 30 MB"}, 400)
            stem = Path(str(body.get("name") or "image")).name
            stem = re.sub(r"[^A-Za-z0-9._-]+", "_", stem) or "image"
            ext = Path(stem).suffix.lower()
            if ext not in MEDIA_EXT:
                stem, ext = Path(stem).stem or "image", ".png"
            media.mkdir(exist_ok=True)
            final, n = stem, 1
            while (media / final).exists():
                final = f"{Path(stem).stem}_{n}{ext}"
                n += 1
            (media / final).write_bytes(blob)
            return self._json({"name": final, "url": f"/data/media/{final}"})
        if method == "DELETE" and name:
            f = media / Path(name).name
            if not f.exists():
                return self._json({"error": "no such media file"}, 404)
            f.unlink()
            return self._json({"deleted": name})
        return self._json({"error": "bad media request"}, 400)

    def _static_ok(self):
        """The stdlib clamps leading .. lexically, but a drive component
        (C:/...), a symlink inside ROOT, or another stdlib quirk could still
        anchor a request outside the folder — resolved paths must stay put."""
        p = os.path.realpath(self.translate_path(self.path))
        return p == ROOT_REAL or p.startswith(ROOT_REAL + os.sep)

    def do_GET(self):
        r = self._route("GET")
        if r is not None:
            return
        if not self._static_ok():
            return self._json({"error": "not found"}, 404)
        super().do_GET()

    def do_HEAD(self):
        if not self._static_ok():
            return self._json({"error": "not found"}, 404)
        super().do_HEAD()

    def do_POST(self):
        r = self._route("POST")
        if r is not None:
            return
        self._json({"error": "not found"}, 404)

    def do_PATCH(self):
        r = self._route("PATCH")
        if r is not None:
            return
        self._json({"error": "not found"}, 404)

    def do_DELETE(self):
        r = self._route("DELETE")
        if r is not None:
            return
        self._json({"error": "not found"}, 404)


def main():
    global PORT
    if "--port" in sys.argv:
        PORT = int(sys.argv[sys.argv.index("--port") + 1])
    # loopback by default: the API has no auth, so nothing on the network
    # should reach it unless you opt in with --host
    host = "127.0.0.1"
    if "--host" in sys.argv:
        host = sys.argv[sys.argv.index("--host") + 1]
    ensure_data()
    url = f"http://localhost:{PORT}"
    try:
        httpd = ThreadingHTTPServer((host, PORT), Handler)
    except OSError:
        print(f"Port {PORT} is already in use — an older Studybench server is")
        print("probably still running in another window. Open " + url + " to use it,")
        print("or close that window (or start with --port N) and run again.")
        sys.exit(1)
    print(f"Studybench running at {url}   (data: {DATA})")
    if "--no-browser" not in sys.argv:
        # Query the launch URL by index.html's mtime: a browser that cached the
        # bare URL under an older server misses its cache entry and paints the
        # new version on the first load instead of the stale shell.
        idx = os.path.join(str(ROOT), "index.html")
        stamp = int(os.path.getmtime(idx)) if os.path.exists(idx) else 1
        threading.Timer(0.7, lambda: webbrowser.open(f"{url}/index.html?v={stamp}")).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()