"""Servidor local sin caché: python scripts/serve.py [puerto] [--jugar | --editor]"""
import functools
import json
import re
import socket
import sys
import tempfile
import webbrowser
from contextlib import closing, contextmanager
from hashlib import sha256
from http.client import HTTPConnection, HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread


ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_ID = sha256(str(ROOT).encode()).hexdigest()
FACADES = ROOT / 'assets' / 'facades'
MAP_EDITS = ROOT / 'data' / 'map-edits.json'
MAP_EDIT_LOCK = ROOT / 'raw' / 'map-edits.lock'
MAP_ID = re.compile(r'[A-Za-z0-9_-]{1,80}')


@contextmanager
def lock_map_edits():
    # Dos servidores locales pueden compartir el mismo archivo (juego y editor).
    MAP_EDIT_LOCK.parent.mkdir(exist_ok=True)
    with MAP_EDIT_LOCK.open('a+b') as lock:
        if sys.platform == 'win32':
            import msvcrt
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_LOCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def valid_target(target):
    return (isinstance(target, dict) and target.keys() == {'type', 'id', 'name', 'at'}
            and target['type'] in ('building', 'monument', 'street')
            and isinstance(target['id'], str) and MAP_ID.fullmatch(target['id'])
            and isinstance(target['name'], str)
            and isinstance(target['at'], list) and len(target['at']) == 2
            and all(type(value) in (float, int) and -1e6 <= value <= 1e6 for value in target['at']))


def valid_cell(cell):
    return (isinstance(cell, list) and len(cell) == 3
            and all(type(value) is int and -1e6 <= value <= 1e6 for value in cell)
            and 0 < cell[2] <= 1000)


def valid_request(request):
    if not isinstance(request, dict) or request.keys() - {'cells'} != {'id', 'kind', 'note', 'targets'}:
        return False
    cells = request.get('cells', [])
    return (isinstance(request['id'], str) and MAP_ID.fullmatch(request['id'])
            and request['kind'] in ('modelar', 'corregir', 'colocar')
            and isinstance(request['note'], str) and len(request['note']) <= 2000
            and isinstance(request['targets'], list)
            and all(valid_target(target) for target in request['targets'])
            and isinstance(cells, list) and all(valid_cell(cell) for cell in cells)
            and bool(request['targets'] or cells))


def valid_road_edit(edit):
    return (isinstance(edit, dict) and edit.keys() == {'forward', 'backward'}
            and all(type(value) is int and 0 <= value <= 12 for value in edit.values())
            and 1 <= sum(edit.values()) <= 12)


def valid_building_edit(edit):
    return (isinstance(edit, dict) and edit.keys() - {'color'} == {'reconstruct'}
            and type(edit['reconstruct']) is bool
            and ('color' not in edit or isinstance(edit['color'], str) and re.fullmatch(r'#[A-Fa-f0-9]{6}', edit['color'])))


def valid_object_edit(edit):
    return (isinstance(edit, dict) and edit.keys() == {'id', 'kind', 'x', 'z', 'heading'}
            and isinstance(edit['id'], str) and MAP_ID.fullmatch(edit['id'])
            and edit['kind'] in ('tree', 'bench', 'lamp', 'planter')
            and all(type(edit[axis]) in (int, float) and abs(edit[axis]) <= 1e6 for axis in ('x', 'z'))
            and type(edit['heading']) is int and 0 <= edit['heading'] < 360)


def valid_edit_dict(value, validate):
    return isinstance(value, dict) and all(MAP_ID.fullmatch(key) and validate(edit) for key, edit in value.items())


def valid_edit_list(value, validate):
    return (isinstance(value, list) and all(validate(edit) for edit in value)
            and len({edit['id'] for edit in value}) == len(value))


def valid_map_edits(edits):
    return (isinstance(edits, dict) and edits.keys() - {'roads', 'buildings', 'objects'} == {'revision', 'headings', 'requests'}
            and type(edits['revision']) is int and edits['revision'] >= 0
            and valid_edit_dict(edits['headings'], lambda heading: type(heading) is int and 0 <= heading < 360)
            and valid_edit_list(edits['requests'], valid_request)
            and valid_edit_dict(edits.get('roads', {}), valid_road_edit)
            and valid_edit_dict(edits.get('buildings', {}), valid_building_edit)
            and valid_edit_list(edits.get('objects', []), valid_object_edit))


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/save/map-edits':
            self.save_map_edits()
            return
        # tools/rectify.html guarda aquí las fachadas rectificadas.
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

    def save_map_edits(self):
        port = self.server.server_port
        origin = self.headers.get('Origin')
        host = self.headers.get('Host')
        if host not in (f'127.0.0.1:{port}', f'localhost:{port}') or origin != f'http://{host}':
            self.send_error(403)
            return
        if self.headers.get_content_type() != 'application/json':
            self.send_error(415)
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 2_000_000:
                self.send_error(413)
                return
            edits = json.loads(self.rfile.read(size).decode('utf-8'))
            if not valid_map_edits(edits):
                raise ValueError('Formato de edición inválido')
            # Comprueba que se puede guardar en UTF-8 antes de abrir el archivo.
            edits['revision'] += 1
            body = (json.dumps(edits, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
        except (ValueError, RecursionError):
            self.send_error(400)
            return
        try:
            with lock_map_edits():
                current = json.loads(MAP_EDITS.read_text(encoding='utf-8'))
                if current['revision'] != edits['revision'] - 1:
                    self.send_error(409)
                    return
                with tempfile.NamedTemporaryFile(dir=MAP_EDITS.parent, delete=False) as file:
                    temporary = Path(file.name)
                    try:
                        file.write(body)
                        file.close()
                        temporary.replace(MAP_EDITS)
                    finally:
                        temporary.unlink(missing_ok=True)
        except (OSError, ValueError, KeyError):
            self.send_error(500)
            return
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Cartagena-Workspace', WORKSPACE_ID)
        super().end_headers()


def open_in_browser(url):
    try:
        if webbrowser.open(url):
            return True
    except (OSError, webbrowser.Error):
        pass
    print(f'Abre esta dirección en el navegador: {url}', flush=True)
    return False


def running_workspace(port, page):
    try:
        with closing(HTTPConnection('127.0.0.1', port, timeout=2)) as connection:
            connection.request('GET', page)
            with connection.getresponse() as response:
                if response.status != 200:
                    return False
                workspace_id = response.getheader('X-Cartagena-Workspace')
                if workspace_id:
                    return workspace_id == WORKSPACE_ID
                # El juego se puede abrir también desde una versión anterior del servidor.
                if page == '/':
                    index = (ROOT / 'index.html').read_bytes()
                    return response.read(len(index) + 1) == index
    except (OSError, HTTPException):
        pass
    return False


class LocalServer(ThreadingHTTPServer):
    def server_bind(self):
        # En Windows, SO_REUSEADDR permitiría dos servidores en la misma dirección.
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.allow_reuse_address = False
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def run(port, page=None):
    try:
        server = LocalServer(('127.0.0.1', port), functools.partial(Handler, directory=str(ROOT)))
    except OSError:
        if not page or not running_workspace(port, page):
            raise
        if not open_in_browser(f'http://127.0.0.1:{port}{page}'):
            raise SystemExit(1)
        return
    with server:
        url = f'http://127.0.0.1:{server.server_port}{page or "/"}'
        print(url, flush=True)
        if page:
            Thread(target=open_in_browser, args=(url,), daemon=True).start()
        server.serve_forever()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8794
    page = '/tools/map-editor.html' if '--editor' in sys.argv[2:] else '/' if '--jugar' in sys.argv[2:] else None
    run(port, page)
