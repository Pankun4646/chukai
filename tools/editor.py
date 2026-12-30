from __future__ import annotations

import hashlib
import hmac
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
import webbrowser

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
SITE = ROOT / 'docs'
WORDS = SITE / 'words.json'
FIELDS = json.loads((BASE / 'fields.json').read_text('utf-8'))
ASSETS = ('index.html', 'mark.svg', 'style.css', 'body.woff2', 'title.woff2', 'figures.woff2',
          'guide.js', 'dial.js', 'games.js', 'terms.js', 'fees.js', 'words.js', 'words.json')
ADMIN = ('editor.html', 'editor.css', 'editor.js')
UNSAFE = re.compile(r'[<>\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]|https?:|discord\.gg|@', re.I)
LIMIT = 300000


class EditError(Exception):
    pass


def slots(value):
    return sorted(re.findall(r'\{[^{}]+\}', value))


def validate(obj):
    if not isinstance(obj, dict):
        raise EditError('文面の形式を確認してください。')
    clean = {}
    for key, value in obj.items():
        if key not in FIELDS or not isinstance(value, str):
            raise EditError('編集できない項目が含まれています。')
        group, label, _, base, limit = FIELDS[key]
        text = value.strip()
        if not text or len(text) > limit or UNSAFE.search(text):
            raise EditError(f'{group}の「{label}」を確認してください。空欄やURL、メンション、タグは使えません。上限は{limit}文字です。')
        if slots(text) != slots(base) or text.count('{') != len(slots(base)) or text.count('}') != len(slots(base)):
            raise EditError(f'{group}の「{label}」にある波かっこ付きの言葉はそのまま残してください。')
        if text != base:
            clean[key] = text
    if len(encode(clean)) > LIMIT:
        raise EditError('保存できる文字数を超えました。')
    return clean


def encode(values):
    return (json.dumps(values, ensure_ascii=False, indent=2, sort_keys=True) + '\n').encode('utf-8')


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def git(*args, seconds=15):
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0', GCM_INTERACTIVE='Never')
    output = subprocess.run(['git', *args], env=env, cwd=ROOT, stdin=subprocess.DEVNULL, capture_output=True,
                            timeout=seconds, check=True, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return output.stdout.decode('utf-8').strip()


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
        tmp.flush()
        os.fsync(tmp.fileno())
    try:
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def publish():
    if git('branch', '--show-current') != 'main':
        raise EditError('公開用のmainブランチを開いてください。')
    remote = git('remote', 'get-url', '--push', '--all', 'origin').lower().removesuffix('.git')
    if remote not in ('https://github.com/pankun4646/chukai', 'git@github.com:pankun4646/chukai',
                      'ssh://git@github.com/pankun4646/chukai'):
        raise EditError('登録された公開先が仲介ガイドのリポジトリと違います。')
    heads = git('ls-remote', '--exit-code', 'origin', 'refs/heads/main', seconds=35)
    published = heads.split()[0]
    if not re.fullmatch('[0-9a-f]{40,64}', published):
        raise EditError('公開先の情報を確認できません。')
    try:
        git('merge-base', '--is-ancestor', published, 'HEAD')
    except subprocess.CalledProcessError:
        raise EditError('GitHubに新しい変更があります。変更を取り込んでから編集画面を開き直してください。') from None
    changes = git('log', '--format=', '--name-only', published + '..HEAD', '--').splitlines()
    if any(name and name != 'docs/words.json' for name in changes):
        raise EditError('文面以外に未公開の変更があります。まとめて公開しないように止めました。')
    if git('diff', '--cached', '--name-only'):
        raise EditError('ほかの保存作業が進行中です。終わってからもう一度お試しください。')
    if git('status', '--porcelain', '--', 'docs/words.json'):
        git('commit', '--only', '-m', '仲介ガイドの文面を更新', '--', 'docs/words.json')
    revision = git('rev-parse', 'HEAD')
    if revision != published:
        git('push', 'origin', revision + ':refs/heads/main', seconds=60)
    if git('ls-remote', '--exit-code', 'origin', 'refs/heads/main', seconds=30).split()[0] != revision:
        raise EditError('公開先の確認ができませんでした。保存した文面はPCに残っています。')
    return revision[:8]


class Draft:
    def __init__(self, path=WORDS, history=None):
        self.path = path
        location = Path(os.environ.get('LOCALAPPDATA', Path.home() / '.local' / 'share'))
        self.history = history or location / 'ChukaiGuide' / 'history'
        self.lock = threading.Lock()
        self.active = time.monotonic()
        self.token = secrets.token_urlsafe(32)
        self.previews = {}

    def revisions(self):
        return sorted((p.stem for p in self.history.glob('*.json') if re.fullmatch('[0-9]{8}-[0-9]{6}-[0-9]{6}', p.stem)), reverse=True)[:50]

    def transact(self, action, data):
        with self.lock:
            self.active = time.monotonic()
            raw = self.path.read_bytes()
            current = validate(json.loads(raw.decode('utf-8-sig')))
            if action == 'open':
                return dict(fields=FIELDS, saved=current, history=self.revisions(), version=digest(raw))
            if action == 'history':
                revision = data.get('revision')
                if revision not in self.revisions():
                    raise EditError('履歴が見つかりません。')
                return dict(words=validate(json.loads((self.history / (revision + '.json')).read_text('utf-8-sig'))))
            if action == 'preview':
                words = validate(data.get('words'))
                tag = secrets.token_urlsafe(18)
                self.previews[tag] = encode(words)
                if len(self.previews) > 8:
                    del self.previews[next(iter(self.previews))]
                return dict(id=tag)
            if data.get('version') != digest(raw):
                raise EditError('別の画面で変更されています。上書きせずに止めました。ページを開き直してください。')
            if action == 'save':
                words = validate(data.get('words'))
                if words != current:
                    from datetime import datetime
                    self.history.mkdir(parents=True, exist_ok=True)
                    name = datetime.now().strftime('%Y%m%d-%H%M%S-%f') + '.json'
                    atomic(self.history / name, encode(current))
                    atomic(self.path, encode(words))
                return dict(saved=words, version=digest(self.path.read_bytes()), history=self.revisions())
            if action == 'publish' and self.path == WORDS and data.get('confirm') is True:
                return dict(revision=publish())
            raise EditError('利用できない操作です。')


def create_server(draft):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            return

        def accepted(self):
            return self.headers.get('Host') == host and self.headers.get('Sec-Fetch-Site', 'none') in ('none', 'same-origin')

        def respond(self, code, body=b'', mime='text/plain', preview=False):
            self.send_response(code)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Referrer-Policy', 'no-referrer' if preview else 'same-origin')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('X-Frame-Options', 'SAMEORIGIN' if preview else 'DENY')
            self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors " + ("'self'" if preview else "'none'"))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if not self.accepted():
                return self.respond(403)
            path = urlsplit(self.path).path
            preview = False
            if path == '/favicon.ico':
                return self.respond(204)
            if path == '/':
                name = 'editor.html'
                raw = (BASE / name).read_bytes()
            elif path[1:] in ADMIN:
                name = path[1:]
                raw = (BASE / name).read_bytes()
            else:
                match = re.fullmatch(r'/view/([-_0-9a-zA-Z]+)/([a-z0-9.]+)?', path)
                if not match or match[1] not in draft.previews:
                    return self.respond(404)
                preview = True
                name = match[2] or 'index.html'
                if name not in ASSETS:
                    return self.respond(404)
                raw = draft.previews[match[1]] if name == 'words.json' else (SITE / name).read_bytes()
            mime = {'.js':'text/javascript', '.json':'application/json', '.css':'text/css', '.woff2':'font/woff2', '.html':'text/html'}.get(Path(name).suffix, mimetypes.guess_type(name)[0])
            self.respond(200, raw, mime, preview)

        def do_POST(self):
            if (not self.accepted() or self.headers.get('Origin') != origin or
                not hmac.compare_digest(self.headers.get('X-Editor-Key','').encode(), draft.token.encode()) or
                self.headers.get_content_type() != 'application/json'):
                return self.respond(403)
            if not re.fullmatch('/api/(open|history|preview|save|publish)', self.path):
                return self.respond(404)
            try:
                length = int(self.headers.get('Content-Length','0'))
                if not 0 < length <= LIMIT * 2:
                    return self.respond(413)
                payload = json.loads(self.rfile.read(length).decode())
                if not isinstance(payload, dict):
                    return self.respond(400)
                result = draft.transact(self.path.split('/')[-1], payload)
                self.respond(200, encode(result), 'application/json')
            except EditError as error:
                self.respond(400, encode({'error':str(error)}), 'application/json')
            except (subprocess.SubprocessError, FileNotFoundError):
                self.respond(409, encode({'error':'GitHubとの同期を確認できません。PCの保存内容は残っています。接続とGitのログインを確かめてください。'}), 'application/json')
            except (OSError, ValueError, RecursionError):
                self.respond(400, encode({'error':'ファイルや入力内容を確認してください。'}), 'application/json')

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    host = f'127.0.0.1:{server.server_port}'
    origin = 'http://' + host
    return server, origin


def main():
    draft = Draft()
    server, origin = create_server(draft)
    server.timeout = 2
    if not webbrowser.open(origin + '/#' + draft.token):
        server.server_close()
        raise SystemExit('標準ブラウザを開けません。')
    print('仲介ガイドの編集画面を開きました。このウィンドウを閉じると終了します。')
    try:
        while time.monotonic() - draft.active < 3600:
            server.handle_request()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
