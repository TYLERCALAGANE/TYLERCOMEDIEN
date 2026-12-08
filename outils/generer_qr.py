"""Crée des fichiers QR PNG et SVG statiques pour une adresse HTTPS.

Usage : python3 outils/generer_qr.py URL CHEMIN_SANS_EXTENSION [LIBELLÉ]
La bibliothèque qrcodegen est de Project Nayuki, sous licence MIT (voir vendor/).
"""

import sys
from html import escape
from pathlib import Path
from struct import pack
from urllib.parse import urlsplit
from zlib import compress, crc32

from vendor.qrcodegen import QrCode


def png_chunk(kind, data):
    return pack(">I", len(data)) + kind + data + pack(">I", crc32(kind + data))


def generer(adresse, destination, libelle="site Tyler Calagane"):
    url = urlsplit(adresse)
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        raise ValueError("Le QR doit pointer directement vers une adresse HTTPS.")

    qr = QrCode.encode_text(adresse, QrCode.Ecc.HIGH)
    marge = 4
    taille = qr.get_size() + 2 * marge
    echelle = 20
    fond = (245, 242, 234)
    encre = (27, 40, 52)
    pixels = []
    rectangles = []
    for y in range(taille):
        ligne = []
        for x in range(taille):
            noir = (marge <= x < taille - marge and marge <= y < taille - marge
                    and qr.get_module(x - marge, y - marge))
            ligne.append(encre if noir else fond)
            if noir:
                rectangles.append(f"M{x} {y}h1v1h-1z")
        pixels.append(ligne)

    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {taille} {taille}" '
           f'role="img" aria-label="QR code {escape(libelle, quote=True)}">\n'
           f'  <title>{escape(libelle)} - {escape(adresse)}</title>\n'
           f'  <rect width="{taille}" height="{taille}" fill="#F5F2EA"/>\n'
           f'  <path d="{"".join(rectangles)}" fill="#1B2834"/>\n'
           '</svg>\n')
    destination = Path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.with_suffix(".svg").write_text(svg, encoding="utf-8")

    ligne_agrandie = lambda ligne: b"".join(bytes(couleur) * echelle for couleur in ligne)
    brut = b"".join((b"\0" + ligne_agrandie(ligne)) * echelle for ligne in pixels)
    cote = taille * echelle
    png = (b"\x89PNG\r\n\x1a\n"
           + png_chunk(b"IHDR", pack(">IIBBBBB", cote, cote, 8, 2, 0, 0, 0))
           + png_chunk(b"IDAT", compress(brut, 9))
           + png_chunk(b"IEND", b""))
    destination.with_suffix(".png").write_bytes(png)
    print(f"QR créé pour {adresse} ({cote} x {cote} pixels)")


if __name__ == "__main__":
    if len(sys.argv) not in (3, 4):
        raise SystemExit("Usage : python3 outils/generer_qr.py URL CHEMIN_SANS_EXTENSION [LIBELLÉ]")
    generer(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) == 4 else "site Tyler Calagane")
