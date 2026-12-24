"""Installe le moteur de montage dans la vitrine générée, jamais dans le dépôt."""
from base64 import b64encode
from hashlib import sha512
from pathlib import Path
import tarfile
import time
import urllib.request

VERSION = "0.12.10"
INTEGRITE = "dzNplnn2Nxle2c2i2rrDhqcB19q9cglCkWnoMTDN9Q9l3PvdjZWd1HfSPjCNWc/p8Q3CT+Es9fWOR0UhAeYQZA=="
ROOT = Path(__file__).resolve().parents[1]


def installer():
    dossier = ROOT / "dist/assets/moteur-video"
    dossier.mkdir(parents=True, exist_ok=True)
    archive = ROOT / ".cache-videos" / f"core-{VERSION}.tgz"
    archive.parent.mkdir(parents=True, exist_ok=True)
    for essai in range(3):
        try:
            if not archive.is_file():
                url = f"https://registry.npmjs.org/@ffmpeg/core/-/core-{VERSION}.tgz"
                with urllib.request.urlopen(url, timeout=60) as reponse:
                    archive.write_bytes(reponse.read())
            if b64encode(sha512(archive.read_bytes()).digest()).decode() != INTEGRITE:
                archive.unlink()
                raise ValueError("Archive FFmpeg non conforme")
            break
        except (OSError, ValueError):
            if essai == 2:
                raise
            time.sleep(2)
    with tarfile.open(archive, "r:gz") as paquet:
        for fichier in ["ffmpeg-core.js", "ffmpeg-core.wasm"]:
            contenu = paquet.extractfile(f"package/dist/umd/{fichier}").read()
            (dossier / fichier).write_bytes(contenu)


if __name__ == "__main__":
    installer()
