#!/usr/bin/env python3
"""Live HD : reçoit la vidéo du jeu depuis Chrome et l'envoie au site de live. Rien n'est enregistré, la clé reste en mémoire."""
import collections, json, os, re, secrets, shutil, signal, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = int(os.environ.get('LIVE_PORT', '8787'))
ICI = os.path.dirname(os.path.abspath(__file__))
JETON = secrets.token_urlsafe(24)
HOTES = {f'{h}:{PORT}' for h in ('localhost', '127.0.0.1', 'penguin.linux.test')}
MAX_FILE = 24 * 1024 * 1024
verrou = threading.Lock()


class Envoi:
    """Une diffusion : une file de morceaux, un ffmpeg qui recopie l'image sans la recompresser."""

    def __init__(self, cible, cle, essai):
        self.id = secrets.token_hex(8)
        self.secrets = [s for s in (cible, cle) if s]
        self.file, self.poids, self.cond = collections.deque(), 0, threading.Condition()
        self.images = self.recu = 0
        self.arret = self.trop = self.connecte = False
        self.journal = collections.deque(maxlen=12)
        sortie = ['-f', 'null', '-'] if essai else ['-flvflags', 'no_duration_filesize', '-f', 'flv', cible]
        entree = ['ffmpeg', '-hide_banner', '-loglevel', 'warning', '-nostats', '-analyzeduration', '500000', '-probesize', '200000',
                  '-f', 'matroska', '-i', 'pipe:0', '-map', '0:v:0']
        # l'envoi est seul dans son ffmpeg : si le site coupe, il s'arrête, et la page le voit tout de suite
        self.p = subprocess.Popen(
            [*entree, '-map', '0:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2',
             '-af', 'aresample=async=1000:first_pts=0', '-progress', 'pipe:1', *sortie],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        # un 2e, très léger, écrit une ligne par image : c'est le compteur
        self.c = subprocess.Popen([*entree, '-c', 'copy', '-flush_packets', '1', '-f', 'framecrc', 'pipe:1'],
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        for f in (self._ecrire, self._progres, self._compter, self._erreurs):
            threading.Thread(target=f, daemon=True).start()

    def ajouter(self, octets):
        with self.cond:
            if self.arret or self.p.poll() is not None:
                return False
            if self.poids + len(octets) > MAX_FILE:
                self.trop = True
                return False
            self.file.append(octets)
            self.poids += len(octets)
            self.recu += len(octets)
            self.cond.notify()
            return True

    def _ecrire(self):
        try:
            while True:
                with self.cond:
                    while not self.file and not self.arret:
                        self.cond.wait()
                    if not self.file:
                        break
                    m = self.file[0]
                self.p.stdin.write(m)
                self.p.stdin.flush()
                self.c.stdin.write(m)
                self.c.stdin.flush()
                with self.cond:
                    self.file.popleft()
                    self.poids -= len(m)
        except (OSError, ValueError):
            pass
        finally:
            for x in (self.p, self.c):
                try:
                    x.stdin.close()
                except OSError:
                    pass

    def _progres(self):
        for l in self.p.stdout:
            if re.match(rb'out_time_us=0*[1-9]', l):
                self.connecte = True

    def _compter(self):
        for l in self.c.stdout:
            if not l.startswith(b'#'):
                self.images += 1

    def _erreurs(self):
        for l in self.p.stderr:
            t = l.decode('utf-8', 'replace').strip()
            for s in self.secrets:
                t = t.replace(s, '***')
            self.journal.append(re.sub(r'rtmps?://\S+', 'rtmp://***', t)[:300])

    def finir(self, vite=False):
        with self.cond:
            self.arret = True
            if vite:
                self.file.clear()
                self.poids = 0
            self.cond.notify()
        try:
            self.p.wait(1 if vite else 6)
        except subprocess.TimeoutExpired:
            self.p.kill()
            self.p.wait()
        self.c.kill()
        self.c.wait()

    def etat(self):
        return {'id': self.id, 'images': self.images, 'recu': self.recu, 'attente': self.poids, 'trop': self.trop, 'connecte': self.connecte,
                'fini': self.p.poll() is not None, 'code': self.p.poll(), 'journal': list(self.journal)}


class Chat:
    """Le lecteur du chat TikTok tourne à part : s'il plante, le live continue."""

    def __init__(self, pseudo):
        self.pseudo, self.num, self.file = pseudo, 0, collections.deque(maxlen=2000)
        self.dit = {'etat': 'attente', 'phrase': 'Connexion à TikTok…'}
        env = os.path.join(ICI, 'env', 'bin', 'python')
        self.p = subprocess.Popen([os.environ.get('LIVE_CHAT_PYTHON') or (env if os.path.exists(env) else sys.executable),
                                   os.environ.get('LIVE_CHAT') or os.path.join(ICI, 'chat.py'), pseudo],
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL)
        threading.Thread(target=self._lire, daemon=True).start()

    def _lire(self):
        for l in self.p.stdout:
            try:
                d = json.loads(l)
            except ValueError:
                continue
            if 'e' in d:
                self.num += 1
                self.file.append((self.num, d['e']))
            elif 'etat' in d:
                self.dit = {'etat': d['etat'], 'phrase': d.get('phrase', '')}
        self.dit = {'etat': 'panne', 'phrase': "Le lecteur du chat s'est arrêté. Refais l'installation de l'appli."}

    def depuis(self, n):
        return {**self.dit, 'pseudo': self.pseudo, 'num': self.num, 'evenements': [e for i, e in list(self.file) if i > n]}

    def finir(self):
        self.p.kill()
        self.p.wait()


envoi = None
chat = None


class Serveur(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):  # page fermée ou rechargée : normal
            super().handle_error(request, client_address)


class Page(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def rendre(self, code, corps, type_='application/json'):
        b = corps if isinstance(corps, bytes) else json.dumps(corps).encode()
        self.send_response(code)
        for k, v in (('Content-Type', type_), ('Content-Length', str(len(b))), ('Cache-Control', 'no-store'),
                     ('X-Frame-Options', 'DENY'), ('X-Content-Type-Options', 'nosniff'), ('Referrer-Policy', 'no-referrer')):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)

    def refuse(self, code, mot):
        self.close_connection = True
        self.rendre(code, {'erreur': mot})

    def do_GET(self):
        if self.headers.get('Host') not in HOTES:
            return self.refuse(403, 'hote')
        u = urlparse(self.path).path
        if u == '/':
            with open(os.path.join(ICI, 'page.html'), encoding='utf-8') as f:
                return self.rendre(200, f.read().replace('__JETON__', JETON).encode(), 'text/html; charset=utf-8')
        if u == '/etat':
            if not secrets.compare_digest(self.headers.get('X-Jeton', ''), JETON):
                return self.refuse(403, 'jeton')
            return self.rendre(200, envoi.etat() if envoi else {'id': None})
        if u == '/chat':
            if not secrets.compare_digest(self.headers.get('X-Jeton', ''), JETON):
                return self.refuse(403, 'jeton')
            n = parse_qs(urlparse(self.path).query).get('depuis', ['0'])[0]
            c = chat
            return self.rendre(200, c.depuis(int(n) if n.isdecimal() else 0) if c else {'etat': None})
        self.refuse(404, 'rien ici')

    def do_POST(self):
        global envoi, chat
        # une autre page web ouverte dans Chrome ne doit pas pouvoir piloter le live
        if self.headers.get('Host') not in HOTES or not secrets.compare_digest(self.headers.get('X-Jeton', ''), JETON):
            return self.refuse(403, 'jeton')
        try:
            n = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            n = -1
        if not 0 <= n <= MAX_FILE:
            return self.refuse(413, 'taille')
        corps, u = self.rfile.read(n), urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == '/morceau':
            e = envoi
            if not e or q.get('id') != [e.id]:
                return self.rendre(409, {'erreur': 'fini'})
            return self.rendre(200 if e.ajouter(corps) else 409, {})
        if u.path == '/chat/debut':
            pseudo = corps.decode('utf-8', 'replace').strip()
            if not re.fullmatch(r'[A-Za-z0-9_.]{2,40}', pseudo):
                return self.rendre(400, {'erreur': 'pseudo'})
            with verrou:
                if chat:
                    chat.finir()
                chat = Chat(pseudo)
            return self.rendre(200, {})
        if u.path == '/chat/fin':
            with verrou:
                if chat:
                    chat.finir()
                chat = None
            return self.rendre(200, {})
        if u.path == '/debut':
            try:
                d = json.loads(corps)
                essai, url, cle = bool(d.get('essai')), str(d.get('url', '')).strip(), str(d.get('cle', '')).strip()
            except (ValueError, AttributeError):
                return self.rendre(400, {'erreur': 'demande'})
            cible = ''
            if not essai:
                if not re.fullmatch(r'rtmps?://[A-Za-z0-9.-]+(:\d+)?(/[^\s]*)?', url):
                    return self.rendre(400, {'erreur': 'adresse'})
                if not cle or re.search(r'\s', cle):
                    return self.rendre(400, {'erreur': 'cle'})
                cible = url.rstrip('/') + '/' + cle.lstrip('/')
            with verrou:
                if envoi:
                    envoi.finir(vite=True)
                envoi = Envoi(cible, cle, essai)
                return self.rendre(200, {'id': envoi.id})
        if u.path == '/fin':
            with verrou:
                e = envoi
                if e and q.get('id') == [e.id]:
                    e.finir()
            return self.rendre(200, e.etat() if e else {})
        self.refuse(404, 'rien ici')


def ouvrir():
    for c in ('garcon-url-handler', 'xdg-open'):
        if shutil.which(c):
            subprocess.Popen([c, f'http://localhost:{PORT}/'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return


def stop(*_):
    raise KeyboardInterrupt


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, stop)  # fermer l'appli ferme aussi ses lecteurs
    if not shutil.which('ffmpeg'):
        sys.exit("Il manque ffmpeg : relance l'installation.")
    try:
        s = Serveur(('127.0.0.1', PORT), Page)
    except OSError:
        s = None  # déjà lancé : on ouvre juste la page
    if '--sans-page' not in sys.argv:
        ouvrir()
    if s:
        print(f'Live HD est prêt : http://localhost:{PORT}/')
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if chat:
                chat.finir()
            if envoi:
                envoi.finir(vite=True)
