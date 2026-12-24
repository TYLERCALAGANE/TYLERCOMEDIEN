"""Prépare des copies vidéo compatibles web, sans modifier les fichiers originaux."""
from hashlib import sha256
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile

FORMATS_A_ENCODER = {".mov", ".m4v", ".avi", ".mkv", ".ogv"}
LIMITE = 25_000_000
PIXELS_AVC = {"yuv420p", "yuvj420p"}  # 4:2:0 sur 8 bits, plage limitée ou complète
# Toute modification de la recette invalide aussi les copies mises en cache.
RECETTE = sha256(Path(__file__).read_bytes()).hexdigest()[:12]


def executer(cmd, *, timeout=300):
    return subprocess.run(cmd, check=True, capture_output=True, timeout=timeout).stdout


def sonder(source):
    return json.loads(executer([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file,pipe",
        "-show_streams", "-show_format", "-of", "json", str(source),
    ], timeout=30))


def pistes(infos):
    flux = infos.get("streams", [])
    video = next((p for p in flux if p.get("codec_type") == "video"
                  and not p.get("disposition", {}).get("attached_pic")), None)
    audio = next((p for p in flux if p.get("codec_type") == "audio"), None)
    return video, audio


def duree(infos):
    try:
        secondes = float(infos.get("format", {}).get("duration", 0))
        return secondes if math.isfinite(secondes) and secondes > 0 else 0
    except (ValueError, TypeError):
        return 0


def encoder(source, sortie):
    infos = sonder(source)
    video, audio = pistes(infos)
    if video is None:
        raise ValueError("Aucune piste vidéo exploitable.")
    entree = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-xerror",
              "-protocol_whitelist", "file,pipe", "-i", str(source),
              "-map", "0:V:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1"]
    fin = ["-movflags", "+faststart", str(sortie)]
    # Si les pistes sont déjà compatibles, changer uniquement de conteneur évite une perte de qualité.
    if (video.get("codec_name") == "h264" and video.get("pix_fmt") in PIXELS_AVC
            and (not audio or (audio.get("codec_name") == "aac" and audio.get("channels", 0) <= 2))):
        try:
            executer(entree + ["-c", "copy"] + fin)
            if 0 < sortie.stat().st_size <= LIMITE:
                verifier(sortie)
                return
        except (ValueError, subprocess.CalledProcessError):
            pass
        sortie.unlink(missing_ok=True)
    # H.264 8 bits, AAC stéréo, orientation prise en compte par FFmpeg, proportions conservées.
    codec = ["-c:v", "libx264", "-preset", "fast", "-threads", "2",
             "-pix_fmt", "yuv420p", "-vf",
             "scale=w='min(1920,iw)':h='min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2:out_range=tv", "-color_range", "tv",
             "-c:a", "aac", "-b:a", "128k", "-ac", "2"]
    executer(entree + codec + ["-crf", "21"] + fin)
    if sortie.stat().st_size > LIMITE:
        # Seconde tentative avec un débit adapté à la durée, jamais avec -fs (qui couperait la vidéo).
        secondes = duree(infos)
        debit = int(LIMITE * 8 * 0.88 / secondes / 1000) - (128 if audio else 0) if secondes else 0
        if debit < 80:
            raise ValueError("La vidéo est trop longue pour une copie de 25 Mo sans dégradation excessive.")
        executer(entree + codec + ["-b:v", f"{debit}k", "-maxrate", f"{debit}k",
                                  "-bufsize", f"{debit * 2}k"] + fin)
    if not 0 < sortie.stat().st_size <= LIMITE:
        raise ValueError("La copie MP4 dépasse la taille maximale autorisée.")


def verifier(sortie):
    infos = sonder(sortie)
    video, audio = pistes(infos)
    if (not video or video.get("codec_name") != "h264" or video.get("pix_fmt") not in PIXELS_AVC
            or (audio and audio.get("codec_name") != "aac") or not duree(infos)):
        raise ValueError(f"MP4 invalide : vidéo={(video or {}).get('codec_name')}, "
                         f"pixels={(video or {}).get('pix_fmt')}, audio={(audio or {}).get('codec_name')}, "
                         f"durée={duree(infos)}.")
    return infos


def vignette(sortie, affiche, infos):
    seconde = min(1.0, duree(infos) / 2)
    executer(["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
              "-ss", str(seconde), "-i", str(sortie), "-map", "0:V:0", "-frames:v", "1",
              "-vf", "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease",
              "-q:v", "3", str(affiche)], timeout=30)


def preparer_copie(source, destination, cache):
    if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        raise ValueError("FFmpeg/FFprobe indisponibles sur cette machine.")
    identifiant = sha256(source.read_bytes()).hexdigest()
    dossier = cache / RECETTE
    dossier.mkdir(parents=True, exist_ok=True)
    mp4 = dossier / f"{identifiant}.mp4"
    jpg = dossier / f"{identifiant}.jpg"
    infos = None
    if mp4.is_file():
        try:
            if not 0 < mp4.stat().st_size <= LIMITE:
                raise ValueError("Taille du cache invalide.")
            infos = verifier(mp4)
        except (OSError, ValueError, subprocess.SubprocessError):
            mp4.unlink(missing_ok=True)
            jpg.unlink(missing_ok=True)
    if infos is None:
        with tempfile.TemporaryDirectory(dir=dossier) as travail:
            temporaire = Path(travail) / "video.mp4"
            encoder(source, temporaire)
            infos = verifier(temporaire)
            temporaire.replace(mp4)
    if not jpg.is_file():
        try:
            vignette(mp4, jpg, infos)
        except (OSError, ValueError, subprocess.SubprocessError):
            jpg.unlink(missing_ok=True)  # La vignette n’est pas indispensable à la lecture.
    destination.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(mp4, destination / mp4.name)
    if jpg.is_file() and jpg.stat().st_size:
        shutil.copyfile(jpg, destination / jpg.name)
    return mp4.name, jpg.name if jpg.is_file() and jpg.stat().st_size else None
