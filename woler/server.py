#!/usr/bin/env python3
"""
WOLER — local game server.

Serves the game files and provides a tiny JSON API for save games and a high-score list.
Only uses the Python standard library (Python 3.8+).

    python server.py            -> http://localhost:8000 (opens your browser)
    python server.py --port 9000 --no-browser

API
    GET  /api/ping                 -> {"ok": true}
    GET  /api/load?slot=main       -> {"data": {...} | null}
    POST /api/save   {"slot": "main", "data": {...}|null}
    GET  /api/scores               -> {"scores": [...]}  (best first)
    POST /api/scores {"name", "score", "win", "ending", "weeks"}
"""
import argparse
import json
import re
import threading
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "saves"
SCORES = DATA / "highscores.json"
MAX_BODY = 1_000_000  # 1 MB is plenty for a save game
LOCK = threading.Lock()


def slot_path(slot: str) -> Path:
    clean = re.sub(r"[^a-zA-Z0-9_-]", "", slot or "main")[:32] or "main"
    return DATA / f"save_{clean}.json"


def read_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def write_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(path)  # atomic on the same filesystem


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    # quieter log
    def log_message(self, fmt, *args):
        if "/api/" in (self.path or ""):
            return
        super().log_message(fmt, *args)

    def end_headers(self):
        # never cache during development so changes show up immediately
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            return None
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/api/ping":
            return self.send_json({"ok": True, "game": "WOLER"})
        if url.path == "/api/load":
            slot = parse_qs(url.query).get("slot", ["main"])[0]
            with LOCK:
                return self.send_json({"data": read_json(slot_path(slot), None)})
        if url.path == "/api/scores":
            with LOCK:
                return self.send_json({"scores": read_json(SCORES, [])})
        if url.path.startswith("/saves"):
            return self.send_error(403)
        return super().do_GET()

    def do_POST(self):
        url = urlparse(self.path)
        body = self.read_body()
        if body is None or not isinstance(body, dict):
            return self.send_json({"error": "bad request"}, 400)
        if url.path == "/api/save":
            data = body.get("data")
            path = slot_path(str(body.get("slot", "main")))
            with LOCK:
                if data is None:
                    path.unlink(missing_ok=True)
                elif isinstance(data, dict):
                    write_json(path, data)
                else:
                    return self.send_json({"error": "data must be an object"}, 400)
            return self.send_json({"ok": True})
        if url.path == "/api/scores":
            try:
                entry = {
                    "name": re.sub(r"[<>]", "", str(body.get("name", "Anonymous")))[:16] or "Anonymous",
                    "score": int(body.get("score", 0)),
                    "win": bool(body.get("win")),
                    "ending": str(body.get("ending", ""))[:40],
                    "weeks": max(0, min(5, int(body.get("weeks", 0)))),
                    "date": time.strftime("%Y-%m-%d"),
                }
            except (TypeError, ValueError):
                return self.send_json({"error": "bad score"}, 400)
            with LOCK:
                scores = read_json(SCORES, [])
                scores.append(entry)
                scores.sort(key=lambda s: s["score"], reverse=True)
                write_json(SCORES, scores[:50])
            return self.send_json({"ok": True})
        return self.send_json({"error": "not found"}, 404)


def main():
    ap = argparse.ArgumentParser(description="Run the WOLER game server")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--no-browser", action="store_true")
    args = ap.parse_args()
    DATA.mkdir(exist_ok=True)
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    url = f"http://{'localhost' if args.host in ('127.0.0.1', '0.0.0.0') else args.host}:{args.port}"
    print("=" * 46)
    print("  WOLER is running at  " + url)
    print("  Press Ctrl+C to stop the server.")
    print("=" * 46)
    if not args.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBye!")
        server.server_close()


if __name__ == "__main__":
    main()
