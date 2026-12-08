"""Servidor local sin caché: python scripts/serve.py [puerto]"""
import functools
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


FACADES = Path(__file__).resolve().parent.parent / 'assets' / 'facades'


class Handler(SimpleHTTPRequestHandler):
    # Solo para tools/rectify.html: guarda las fachadas rectificadas.
    def do_POST(self):
        match = re.fullmatch(r'/save/(\d{1,5})\.webp', self.path)
        size = int(self.headers.get('Content-Length', 0))
        origin = self.headers.get('Origin', '')
        local = re.fullmatch(r'http://(127\.0\.0\.1|localhost):\d+', origin)
        if not match or not local or not 0 < size <= 2_000_000:
            self.send_error(403)
            return
        FACADES.mkdir(parents=True, exist_ok=True)
        (FACADES / f'{match[1]}.webp').write_bytes(self.rfile.read(size))
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8794
    root = str(Path(__file__).resolve().parent.parent)
    print(f'http://127.0.0.1:{port}')
    ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=root)).serve_forever()
