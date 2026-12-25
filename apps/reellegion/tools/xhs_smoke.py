"""Run the locked Playwright Core client against the exact extracted ZIP."""
import functools, http.server, json, re, subprocess, tempfile, threading, zipfile, hashlib
from pathlib import Path
from build_xhs import ROOT, ZIP, OUT, NODE, DIST


class Server(http.server.SimpleHTTPRequestHandler):
    # Chrome requests byte ranges for MP3 playback, preloading and seeking.
    def do_GET(self):
        name = Path(self.translate_path(self.path))
        requested = re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
        if not requested or name.suffix!='.mp3' or not name.is_file():
            return super().do_GET()
        data=name.read_bytes()
        left=int(requested[1])
        right=min(int(requested[2] or len(data)-1),len(data)-1)
        if left>right:
            return self.send_error(416)
        self.send_response(206)
        self.send_header('Content-Type','audio/mpeg')
        self.send_header('Accept-Ranges','bytes')
        self.send_header('Content-Length',str(right-left+1))
        self.send_header('Content-Range',f'bytes {left}-{right}/{len(data)}')
        self.send_header('Cache-Control','public, max-age=3600')
        self.end_headers()
        self.wfile.write(data[left:right+1])

    def log_message(self,*args):
        pass


def main():
    build=json.loads((DIST/'xhs-build.json').read_text())
    assert hashlib.sha256(ZIP.read_bytes()).hexdigest()==build['sha256']
    with tempfile.TemporaryDirectory() as temp, zipfile.ZipFile(ZIP) as archive:
        assert all((OUT/path).read_bytes()==archive.read(path) for path in archive.namelist())
        archive.extractall(temp)
        handler=functools.partial(Server,directory=temp)
        http.server.ThreadingHTTPServer.request_queue_size=64
        with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:
                subprocess.run([NODE,ROOT/'xhs/smoke.mjs',f'http://127.0.0.1:{server.server_port}/'],check=True)
            finally:
                server.shutdown()


if __name__=='__main__':
    main()
