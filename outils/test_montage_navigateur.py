"""Test du vrai worker en Chrome sans accès aux identifiants ni au réseau externe."""
import http.server
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import queue
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
# Le navigateur monte un fichier de 500 Mo (clip court et bloc MP4 libre),
# puis doit produire un extrait d’une seconde, avec son et au bon format.
PAGE = b"""<!doctype html><meta charset="utf-8"><script type="module">
const signal = msg => fetch('/controle', {method:'POST', body:JSON.stringify(msg)});
try {
  const worker = new Worker('/assets/montage-worker.js');
  worker.onerror = e => signal({erreur:e.message});
  worker.onmessage = ({ data }) => {
    if(data.type === 'erreur') signal({erreur:data.message});
    if(data.type === 'pret') worker.postMessage({type:'convertir',debut:0.5,fin:1.5});
    if(data.type === 'termine') signal({taille:data.octets.length,son:data.son,codec:data.codec,
      duree:data.duree,largeur:data.largeur,hauteur:data.hauteur}).then(() => location.href = "/interface.html");
  };
  const court = await (await fetch('/clip.mp4')).blob();
  const libre = 500000000 - court.size;
  const entete = new Uint8Array(8);
  new DataView(entete.buffer).setUint32(0,libre);
  entete.set([102,114,101,101],4);
  const bloc = new Blob([new Uint8Array(1000000)]);
  const fichier = new File([court,entete,...Array(Math.floor((libre-8)/bloc.size)).fill(bloc),
    bloc.slice(0,(libre-8)%bloc.size)],'video.mp4',{type:'video/mp4'});
  if(fichier.size !== 500000000) throw Error('Taille de la source');
  worker.postMessage({type:'ouvrir',fichier});
} catch(e) {signal({erreur:e.message})}
</script>"""


def tester():
    navigateur = shutil.which("google-chrome") or shutil.which("chromium")
    if not navigateur:
        raise RuntimeError("Installer Chrome pour le test de montage")
    controle = queue.Queue()
    with tempfile.TemporaryDirectory() as dossier:
        racine = Path(dossier)
        (racine / "index.html").write_bytes(PAGE)
        (racine / "assets").mkdir()
        for fichier in ["montage-worker.js", "reglages-montage.mjs"]:
            shutil.copyfile(DIST / "assets" / fichier, racine / "assets" / fichier)
        shutil.copytree(DIST / "assets/moteur-video", racine / "assets/moteur-video")
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=240x320:r=24:d=3",
                        "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", "3", "-c:v", "libx264",
                        "-c:a", "aac", "-movflags", "+faststart", str(racine / "clip.mp4")], check=True)

        # Une vraie vidéo AVI d’environ 75 Mo, sans audio, compressée en entier dans la fenêtre de montage.
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=640x480:r=24",
                        "-frames:v", "163", "-pix_fmt", "yuv420p", "-c:v", "rawvideo",
                        str(racine / "original.avi")], check=True)
        # 1086 images vidéo non compressées représentent 500 428 800 octets, hors conteneur.
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=640x480:r=24",
                        "-frames:v", "1086", "-pix_fmt", "yuv420p", "-c:v", "rawvideo",
                        str(racine / "long.avi")], check=True)
        page = (DIST / "contribuer/index.html").read_text()
        page = re.sub(r'<script type="module" src="[^"]*contribuer[.]mjs[^"]*"></script>',
                      '<script type="module" src="/assets/test-interface-montage.mjs"></script>', page)
        assert "/assets/test-interface-montage.mjs" in page
        (racine / "interface.html").write_text(page)
        for nom in ["montage.mjs", "style.css", "contribution.css", "etoiles.css"]:
            shutil.copyfile(DIST / "assets" / nom, racine / "assets" / nom)
        shutil.copyfile(ROOT / "outils/test-interface-montage.mjs", racine / "assets/test-interface-montage.mjs")

        class Serveur(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=dossier, **kwargs)

            def do_POST(self):
                message = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                self.send_response(204)
                self.end_headers()
                controle.put(message)

        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Serveur) as serveur:
            threading.Thread(target=serveur.serve_forever, daemon=True).start()
            chrome = subprocess.Popen([navigateur, "--headless", "--disable-gpu", "--disable-dev-shm-usage",
                                       "--no-first-run", "--user-data-dir=" + dossier + "/profil",
                                       f"http://127.0.0.1:{serveur.server_port}/"])
            try:
                resultat = controle.get(timeout=100)
                print("Test de découpe locale", resultat)
                assert "erreur" not in resultat, resultat
                assert resultat["son"] == "aac" and resultat["codec"] == "h264"
                assert 0 < resultat["taille"] <= 25_000_000 and abs(resultat["duree"] - 1) < 0.15
                assert (resultat["largeur"], resultat["hauteur"]) == (240, 320)
                interface = controle.get(timeout=80)
                print("Test du formulaire AVI", interface)
                assert "erreur" not in interface, interface
                assert interface["original"] > 75_000_000 and 0 < interface["taille"] <= 25_000_000
                assert abs(interface["duree"] - 163 / 24) < 0.15
                long = controle.get(timeout=100)
                print("Découpe et compression de 500 Mo", long)
                assert "erreur" not in long, long
                assert long["original"] > 500_000_000 and 0 < long["taille"] <= 25_000_000
                assert abs(long["duree"] - 163 / 24) < 0.15
                assert (long["largeur"], long["hauteur"]) == (640, 480)
            finally:
                chrome.terminate()
                chrome.wait(timeout=10)
                serveur.shutdown()


if __name__ == "__main__":
    tester()
