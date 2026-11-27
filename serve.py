"""Local server for the Neuroform site copy.

Run:  python serve.py   then open http://localhost:5173/
Clean URLs (/work, /about, /contact) and correct MIME types for GLB/BIN/WOFF.
"""
import http.server
import os
import socketserver

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "5173"))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json",
        ".bin": "application/octet-stream",
        ".woff": "font/woff",
        ".woff2": "font/woff2",
        ".webp": "image/webp",
        ".svg": "image/svg+xml",
        ".js": "text/javascript",
        ".mjs": "text/javascript",
    }

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def translate_path(self, path):
        path = path.split("?", 1)[0].split("#", 1)[0]
        translated = super().translate_path(path)
        candidate = translated.rstrip(os.sep)
        if os.path.isfile(candidate):
            return candidate
        if os.path.isfile(candidate + ".html"):
            return candidate + ".html"
        if os.path.isdir(candidate) and os.path.isfile(os.path.join(candidate, "index.html")):
            return os.path.join(candidate, "index.html")
        return translated


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with Server(("127.0.0.1", PORT), Handler) as httpd:
        print(f"Yuvam Kumar portfolio running at http://localhost:{PORT}/  (Ctrl+C to stop)")
        httpd.serve_forever()
