"""Construit le portfolio statique et son catalogue depuis les fiches éditoriales."""
from datetime import date
from hashlib import sha1
from html import escape
from pathlib import Path
import json
import re
import shutil
import subprocess
from urllib.parse import quote, urlsplit
from generer_qr import generer
from encoder_videos import FORMATS_A_ENCODER, preparer_copie

ROOT = Path(__file__).resolve().parents[1]
CONTENU = ROOT / "contenu"
MEDIAS = CONTENU / "medias"
SORTIE = ROOT / "dist"
FORMATS = {
    "image": {".jpg", ".jpeg", ".png", ".webp"},
    "video": {".mp4", ".webm"},
    "pdf": {".pdf"},
    "fichier": {".heic", ".heif", ".dng", ".cr2", ".cr3", ".nef", ".arw",
                ".raf", ".orf", ".rw2", ".mov", ".m4v", ".ogv", ".avi", ".mkv"},
}


def lire_json(chemin):
    return json.loads(chemin.read_text(encoding="utf-8"))


def source_media(media):
    source = media["source"]
    genre = media["type"]
    if genre == "lien":
        url = urlsplit(source)
        if url.scheme != "https" or not url.hostname or url.username or url.password:
            raise ValueError(f"Lien HTTPS invalide : {source}")
        return source

    relatif = Path(source)
    fichier = MEDIAS / relatif
    if (
        relatif.is_absolute()
        or ".." in relatif.parts
        or not fichier.resolve().is_relative_to(MEDIAS.resolve())
        or fichier.suffix.lower() not in FORMATS.get(genre, ())
        or not fichier.is_file()
    ):
        raise ValueError(f"Média absent ou format incompatible : {source}")
    return "medias/" + quote(relatif.as_posix())


def preparer_videos(rubriques):
    """Ajoute les sources de lecture au catalogue généré, sans toucher aux fiches GitHub."""
    for rubrique in rubriques:
        for fiche in rubrique["fiches"]:
            for media in fiche.get("medias", []):
                media.pop("lecture_mp4", None)
                media.pop("affiche_mp4", None)
                if media["type"] != "fichier" or Path(media["source"]).suffix.lower() not in FORMATS_A_ENCODER:
                    continue
                source_media(media)  # Valide également la présence et le chemin de l’original.
                try:
                    fichier, affiche = preparer_copie(MEDIAS / media["source"], SORTIE / "videos-encodees",
                                                      ROOT / ".cache-videos")
                except (OSError, ValueError, subprocess.SubprocessError) as problem:
                    print(f"Conversion impossible pour {fiche['titre']} : {problem} Original conservé en téléchargement.")
                    continue
                media["lecture_mp4"] = f"videos-encodees/{fichier}"
                if affiche:
                    media["affiche_mp4"] = f"videos-encodees/{affiche}"
                print(f"Vidéo MP4 prête : {fiche['titre']}")


def type_affiche(media):
    return "video" if media.get("lecture_mp4") else media["type"]


def afficher_media(media, *, presse=False):
    source = escape(media.get("lecture_mp4") or source_media(media), quote=True)
    libelle = escape(media["libelle"].removeprefix("Télécharger ") if media.get("lecture_mp4") else media["libelle"], quote=True)
    genre = type_affiche(media)
    if genre == "image":
        image = f'<img src="{source}" alt="{libelle}" loading="lazy" decoding="async">'
        if presse:
            return (
                f'<a class="presse-scan" href="{source}" target="_blank" rel="noopener noreferrer">'
                f'{image}<span>Lire en grand</span></a>'
            )
        return image
    if genre == "video":
        vignette = media.get("vignette")
        affiche = escape(source_media({"type": "image", "source": vignette}) if vignette else media.get("affiche_mp4", ""), quote=True)
        poster = f' poster="{affiche}"' if affiche else ""
        return f'<video controls playsinline preload="none" aria-label="{libelle}" src="{source}"{poster}></video>'
    if genre == "pdf" and presse:
        return (
            '<div class="presse-pdf">'
            '<div class="presse-pdf-commandes" role="group" aria-label="Commandes de lecture du PDF">'
            '<button type="button" data-pdf-zoom="-25" aria-label="Réduire le zoom du PDF">−</button>'
            '<output class="presse-pdf-zoom" aria-live="polite">100 %</output>'
            '<button type="button" data-pdf-zoom="25" aria-label="Agrandir le PDF">+</button>'
            f'<a href="{source}" target="_blank" rel="noopener noreferrer">Ouvrir le PDF dans un nouvel onglet</a>'
            '</div>'
            f'<iframe class="presse-pdf-lecteur" src="{source}#zoom=100" title="{libelle}" loading="lazy"></iframe>'
            '</div>'
        )
    if genre == "fichier":
        return f'<a href="{source}" download>{libelle}</a>'
    if genre == "lien":
        return f'<a href="{source}" target="_blank" rel="noopener noreferrer">{libelle}</a>'
    return f'<a href="{source}">{libelle}</a>'


def lire_ordre(rubrique):
    chemin = CONTENU / "ordre" / f"{rubrique}.json"
    if not chemin.is_file():
        return [], None
    octets = chemin.read_bytes()
    ordre = json.loads(octets)
    if not isinstance(ordre, list) or not all(
        isinstance(identifiant, str) and re.fullmatch(r"[a-z0-9-]+", identifiant) for identifiant in ordre
    ) or len(ordre) != len(set(ordre)):
        raise ValueError(f"Ordre des fiches invalide : {chemin}")
    version = sha1(f"blob {len(octets)}\0".encode() + octets).hexdigest()
    return ordre, version


def lire_fiches(rubrique, ordre=()):
    fiches = []
    for chemin in sorted((CONTENU / "fiches" / rubrique).glob("*.json")):
        fiche = lire_json(chemin)
        if not isinstance(fiche.get("titre"), str) or not fiche["titre"].strip():
            raise ValueError(f"Titre manquant : {chemin}")
        if fiche.get("date"):
            fiche["date"] = date.fromisoformat(fiche["date"]).isoformat()
        octets = chemin.read_bytes()
        fiche["id"] = chemin.stem
        fiche["version"] = sha1(f"blob {len(octets)}\0".encode() + octets).hexdigest()
        fiches.append(fiche)
    if rubrique == "livre-d-or":
        return sorted(fiches, key=lambda fiche: (fiche.get("date") or "", -fiche.get("ordre_archive", 100000)), reverse=True)
    fiches.sort(key=lambda fiche: fiche.get("date") or "", reverse=True)
    positions = {identifiant: position for position, identifiant in enumerate(ordre)}
    return sorted(fiches, key=lambda fiche: positions.get(fiche["id"], len(positions)))


def afficher_fiche(fiche, niveau, rubrique):
    titre = escape(fiche["titre"])
    date_fiche = fiche.get("date")
    credit = fiche.get("credit")
    details = []
    if date_fiche:
        annee, mois, jour = date_fiche.split("-")
        details.append(f'<time datetime="{date_fiche}">{jour}/{mois}/{annee}</time>')
    if credit:
        details.append(escape(credit))
    contexte = f"<p>{' · '.join(details)}</p>" if details else ""
    description = fiche.get("description")
    legende = f"<p>{escape(description)}</p>" if description else ""
    sous_categorie = next((item["titre"] for item in rubrique.get("sous_categories", [])
                           if item["id"] == fiche.get("sous_categorie")), None)
    etiquette = f'<p class="sous-categorie">{escape(sous_categorie)}</p>' if sous_categorie else ""
    if rubrique["id"] == "livre-d-or":
        message = fiche.get("description", "").strip()
        if not message:
            raise ValueError(f"Message manquant dans le Livre d’Or : {fiche.get('id', titre)}")
        etoiles = fiche.get("etoiles")
        if etoiles is not None and (type(etoiles) is not int or not 1 <= etoiles <= 5):
            raise ValueError(f"Note invalide dans le Livre d’Or : {fiche.get('id', titre)}")
        note = (f'<span class="etoiles-affiche" role="img" aria-label="{etoiles} étoile{"s" if etoiles > 1 else ""} sur 5">'
                f'{"★" * etoiles}</span>') if etoiles else ""
        date_affichee = f'<time datetime="{date_fiche}">{jour}/{mois}/{annee}</time>' if date_fiche else ""
        return (f'<li class="temoignage"><blockquote><p>{escape(message)}</p></blockquote>{note}'
                f'<p class="signature-temoignage"><span>{titre}</span>{date_affichee}</p></li>')
    presse = rubrique["id"] == "presse"
    medias = "".join(f'<li data-type-media="{escape(type_affiche(media), quote=True)}">{afficher_media(media, presse=presse)}</li>'
                     for media in fiche.get("medias", []))
    galerie = f'<ul class="media">{medias}</ul>' if medias else ""
    return (
        f'<li class="fiche" data-sous-categorie="{escape(fiche.get("sous_categorie", ""), quote=True)}"><h{niveau}>{titre}</h{niveau}>'
        f'{etiquette}{contexte}{legende}{galerie}</li>'
    )


def afficher_rubrique(rubrique, niveau, extra=""):
    identifiant = rubrique["id"]
    titre = escape(rubrique["titre"])
    resume = escape(rubrique["resume"])
    fiches = "".join(afficher_fiche(fiche, niveau + 1, rubrique) for fiche in rubrique["fiches"])
    vide = "Le livre d’or attend ses premiers mots." if identifiant == "livre-d-or" else "La sélection de médias sera prochainement disponible."
    liste = f'<ul class="fiches">{fiches}</ul>' if fiches else f'<p class="rubrique-vide">{vide}</p>'
    if identifiant == "livre-d-or" and fiches:
        nombre = len(rubrique["fiches"])
        liste = f'<p class="temoignages-compte">{nombre} témoignage{"s" if nombre > 1 else ""}</p>' + liste
    sous_nav = ""
    if identifiant in {"book-photo", "performeur"} and any(
        media["type"] == "image" for fiche in rubrique["fiches"] for media in fiche.get("medias", [])
    ):
        sous_nav = '<button class="slideshow-start" type="button">Lancer le diaporama</button>'
    if identifiant == "performeur":
        liste = f'<ul class="fiches">{fiches}</ul>'
        sous_nav += ('<nav class="filtres media-filtres" aria-label="Médias des performances">'
                     '<button type="button" data-media-filtre="image" aria-pressed="true">Photos</button>'
                     '<button type="button" data-media-filtre="video" aria-pressed="false">Vidéos</button></nav>')
        boutons = ''.join(
            f'<button type="button" data-filtre="{escape(item["id"], quote=True)}">{escape(item["titre"])}</button>'
            for item in rubrique["sous_categories"]
        )
        sous_nav += ('<nav class="filtres sous-filtres" aria-label="Types de performances">'
                    '<button type="button" data-filtre="tout" aria-pressed="true">Tout</button>'
                    f'{boutons}</nav>')
        liste += ('<p class="rubrique-vide filtre-vide"'
                  f'{" hidden" if fiches else ""}>Aucun contenu dans cette sous-rubrique pour le moment.</p>')
    return (
        f'<section class="collection{"" if niveau == 3 else " vue"}" id="{identifiant}" aria-labelledby="titre-{identifiant}"{"" if niveau == 3 else " data-vue"}>'
        f'<h{niveau} id="titre-{identifiant}">{titre}</h{niveau}>'
        f'<p class="resume">{resume}</p>{sous_nav}{liste}{extra}</section>'
    )


def construire():
    rubriques = lire_json(CONTENU / "rubriques.json")
    profils = lire_json(CONTENU / "profils.json")
    domaines = {
        "instagram": {"instagram.com", "www.instagram.com"},
        "facebook": {"facebook.com", "www.facebook.com"},
        "tiktok": {"tiktok.com", "www.tiktok.com"},
    }
    for service, hotes in domaines.items():
        valeur = profils.get(service)
        if valeur is None:
            continue
        if not isinstance(valeur, str):
            raise ValueError(f"Profil {service} invalide")
        url = urlsplit(valeur)
        if url.scheme != "https" or url.hostname not in hotes or url.username or url.password:
            raise ValueError(f"Profil {service} invalide")
    email = profils.get("email")
    if email is not None and (not isinstance(email, str) or not re.fullmatch(
        r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", email
    )):
        raise ValueError("Adresse mail de contact invalide")
    liens = []
    if email:
        liens.append(f'<a href="mailto:{escape(email, quote=True)}">{escape(email)} '
                     '<span aria-hidden="true">↗</span></a>')
    titres = {"instagram": "Instagram", "facebook": "Facebook", "tiktok": "TikTok"}
    for service in domaines:
        if profils.get(service):
            titre = titres[service]
            liens.append(f'<a href="{escape(profils[service], quote=True)}" '
                         f'target="_blank" rel="noopener noreferrer">{titre} '
                         '<span aria-hidden="true">↗</span></a>')
    identifiants = [rubrique["id"] for rubrique in rubriques]
    if len(set(identifiants)) != len(identifiants) or any(
        not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", identifiant) for identifiant in identifiants
    ):
        raise ValueError("Identifiants de rubrique invalides ou dupliqués")
    for rubrique in rubriques:
        sous_categories = rubrique.get("sous_categories", [])
        sous_ids = [item["id"] for item in sous_categories]
        if len(set(sous_ids)) != len(sous_ids) or any(
            not re.fullmatch(r"[a-z]+(?:-[a-z]+)*", item) for item in sous_ids
        ):
            raise ValueError(f"Sous-rubriques invalides : {rubrique['id']}")
        if rubrique["id"] == "livre-d-or":
            rubrique["fiches"] = lire_fiches(rubrique["id"])
        else:
            ordre, version = lire_ordre(rubrique["id"])
            rubrique.update(ordre=ordre, ordre_version=version, fiches=lire_fiches(rubrique["id"], ordre))

    if SORTIE.exists():
        shutil.rmtree(SORTIE)
    shutil.copytree(ROOT / "site" / "assets", SORTIE / "assets")
    shutil.copytree(ROOT / "site" / "contribuer", SORTIE / "contribuer")
    preparer_videos(rubriques)

    ecran = {"cinema", "series", "publicites", "emissions"}
    cartes = "".join(afficher_rubrique(item, 3) for item in rubriques if item["id"] in ecran)
    collections = "".join(afficher_rubrique(item, 2) for item in rubriques if item["id"] not in ecran | {"livre-d-or"})
    formulaire_livre = (
        f'<form class="livre-formulaire" id="proposer-message" data-destinataire="{escape(email, quote=True)}">'
        '<h3>Écrire un mot à Tyler</h3>'
        '<p>Ton message sera relu par Tyler ou Cédric avant toute publication.</p>'
        '<label>Nom ou signature <input name="signature" maxlength="120" autocomplete="name" required></label>'
        '<label>Ton message <textarea name="message" rows="5" maxlength="1400" required></textarea></label>'
        '<fieldset class="etoiles-choix"><legend>Ta note (facultative)</legend>'
        + ''.join(f'<label><input type="radio" name="etoiles" value="{note}" aria-label="{note} étoile{"s" if note > 1 else ""}"><span aria-hidden="true"></span></label>' for note in range(5, 0, -1))
        + '<label class="sans-note"><input type="radio" name="etoiles" value="0">Sans note</label>'
        + '</fieldset>'
        '<label class="accord-publication"><input type="checkbox" name="accord" required> '
        'J’accepte que mon message et ma signature soient publiés dans le Livre d’Or après validation.</label>'
        '<button type="submit">Préparer mon message</button>'
        '<p class="livre-info">Une fenêtre de messagerie s’ouvrira. Tu devras envoyer le message depuis ta messagerie pour qu’il parvienne à Tyler.</p>'
        '<p class="livre-statut" role="status" aria-live="polite"></p></form>'
    ) if email else ""
    livre_d_or = next((afficher_rubrique(item, 2, formulaire_livre) for item in rubriques if item["id"] == "livre-d-or"), "")

    modele = (ROOT / "site" / "index.html").read_text(encoding="utf-8")
    portrait = ROOT / "site" / "assets" / "portrait.webp"
    photo = '<img class="hero-portrait" src="assets/portrait.webp" alt="">' if portrait.is_file() else ""
    page = (
        modele.replace("<!-- HERO_PORTRAIT -->", photo)
        .replace("<!-- SCREEN_SECTIONS -->", f'<div class="screen-grid">{cartes}</div>')
        .replace("<!-- PORTFOLIO_SECTIONS -->", collections)
        .replace("<!-- GUESTBOOK_SECTION -->", livre_d_or)
        .replace("<!-- CONTACT_LINKS -->", "\n          ".join(liens))
    )

    qr_sociaux = []
    for service in ("instagram", "tiktok"):
        adresse = profils.get(service)
        if not adresse:
            continue
        libelle = titres[service]
        generer(adresse, SORTIE / "assets" / f"qr-{service}-tyler", f"{libelle} de Tyler Calagane")
        qr_sociaux.append(
            f'<div class="social-qr-item"><img src="assets/qr-{service}-tyler.svg" '
            f'width="112" height="112" alt="QR code du profil {libelle} de Tyler">'
            f'<a href="assets/qr-{service}-tyler.png" download="Tyler-{libelle}-QR.png" '
            f'aria-label="Télécharger le QR code {libelle}">{libelle}</a></div>'
        )
    section_qr = (
        '<div class="contact-card social-qr"><h3>QR codes Instagram et TikTok</h3>'
        f'<div class="social-qr-list">{"".join(qr_sociaux)}</div></div>'
    ) if qr_sociaux else ""
    page = page.replace("<!-- SOCIAL_QR -->", section_qr)
    if MEDIAS.exists():
        shutil.copytree(MEDIAS, SORTIE / "medias")
    (SORTIE / "index.html").write_text(page, encoding="utf-8")
    config = {"rubriques": rubriques}
    (SORTIE / "catalogue.json").write_text(json.dumps(config, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    construire()
