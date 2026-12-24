"""Tests sans média personnel : intégration FFmpeg si l’encodeur est disponible."""
from hashlib import sha256
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import construire
import encoder_videos as enc


class Catalogue(unittest.TestCase):
    def test_plage_complete_h264(self):
        infos = {"format": {"duration": "16.2"}, "streams": [
            {"codec_type": "video", "codec_name": "h264", "pix_fmt": "yuvj420p"},
            {"codec_type": "audio", "codec_name": "aac"}]}
        with patch.object(enc, "sonder", return_value=infos):
            self.assertEqual(enc.verifier("extrait.mp4"), infos)
            infos["streams"][0]["pix_fmt"] = "yuv444p"
            with self.assertRaises(ValueError):
                enc.verifier("extrait.mp4")

    def test_video_convertie_et_vignette(self):
        with tempfile.TemporaryDirectory() as dossier:
            racine = Path(dossier)
            (racine / "test.MOV").write_bytes(b"mock")
            (racine / "v.jpg").write_bytes(b"mock")
            media = {"type": "fichier", "source": "test.MOV", "libelle": "Télécharger test.MOV", "vignette": "v.jpg"}
            fiche = {"titre": "Test", "medias": [media]}
            rubriques = [{"id": "series", "fiches": [fiche]}]
            with patch.object(construire, "MEDIAS", racine), patch.object(construire, "SORTIE", racine / "dist"), \
                    patch.object(construire, "preparer_copie", return_value=("test.mp4", "test.jpg")):
                construire.preparer_videos(rubriques)
                self.assertEqual(media["type"], "fichier")  # fiche d’origine conservée
                self.assertEqual(media["source"], "test.MOV")
                html = construire.afficher_fiche(fiche, 4, rubriques[0])
                self.assertIn('data-type-media="video"', html)
                self.assertIn('src="videos-encodees/test.mp4"', html)
                self.assertIn('poster="medias/v.jpg"', html)
                self.assertNotIn("Télécharger test.MOV", html)
                del media["vignette"]
                self.assertIn('poster="videos-encodees/test.jpg"', construire.afficher_media(media))

    def test_echec_reste_telechargeable(self):
        with tempfile.TemporaryDirectory() as dossier:
            chemin = Path(dossier)
            (chemin / "test.avi").write_bytes(b"mock")
            media = {"type": "fichier", "source": "test.avi", "libelle": "Télécharger test.avi"}
            with patch.object(construire, "MEDIAS", chemin), \
                    patch.object(construire, "preparer_copie", side_effect=ValueError("échec")):
                construire.preparer_videos([{"fiches": [{"titre": "Test", "medias": [media]}]}])
                self.assertNotIn("lecture_mp4", media)
                self.assertIn('download', construire.afficher_media(media))


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg indisponible localement")
class Encodage(unittest.TestCase):
    def test_i3p_si_presente(self):
        # Cas réel déposé avant la mise en place de l’encodeur. La fiche peut être retirée.
        fichiers = list((construire.MEDIAS / "contributions").glob("f45f9b9a-8a91-43d6-8f8f-bedb77d5c68f-4e233e24-*.mov"))
        if not fichiers:
            self.skipTest("Original i3P absent")
        source = fichiers[0]
        with tempfile.TemporaryDirectory() as dossier:
            destination = Path(dossier)
            mp4, jpg = enc.preparer_copie(source, destination, destination / "cache")
            infos = enc.verifier(destination / mp4)
            self.assertLessEqual((destination / mp4).stat().st_size, 25_000_000)
            self.assertAlmostEqual(enc.duree(infos), enc.duree(enc.sonder(source)), delta=0.25)
            self.assertEqual(enc.pistes(infos)[1]["codec_name"], "aac")
            self.assertTrue(jpg and (destination / jpg).stat().st_size)


    def test_mov_avi_mkv(self):
        with tempfile.TemporaryDirectory() as dossier:
            racine = Path(dossier)
            for ext, codec, audio_codec in [("mov", "libx264", "aac"), ("avi", "mpeg4", "pcm_s16le"), ("mkv", "mpeg4", None)]:
                with self.subTest(format=ext):
                    source = racine / ("source." + ext)
                    commande = ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=red:s=320x240:r=24:d=1"]
                    if audio_codec:
                        commande += ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-c:a", audio_codec, "-shortest"]
                    commande += ["-c:v", codec, "-pix_fmt", "yuv420p", "-threads", "2", str(source)]
                    subprocess.run(commande, check=True, timeout=30)
                    empreinte = sha256(source.read_bytes()).hexdigest()
                    destination = racine / "dist"
                    cache = racine / "cache"
                    mp4, jpg = enc.preparer_copie(source, destination, cache)
                    infos = enc.verifier(destination / mp4)
                    video, audio = enc.pistes(infos)
                    self.assertEqual(video["codec_name"], "h264")
                    self.assertAlmostEqual(enc.duree(infos), 1.0, delta=0.25)
                    self.assertEqual(audio["codec_name"] if audio else None, "aac" if audio_codec else None)
                    self.assertLessEqual((destination / mp4).stat().st_size, enc.LIMITE)
                    self.assertEqual(empreinte, sha256(source.read_bytes()).hexdigest())
                    self.assertTrue(jpg and (destination / jpg).stat().st_size)
                    # Une reconstruction doit utiliser la même copie sans réencoder.
                    with patch.object(enc, "encoder", side_effect=AssertionError("cache non utilisé")):
                        self.assertEqual(enc.preparer_copie(source, destination, cache), (mp4, jpg))


if __name__ == "__main__":
    unittest.main(verbosity=2)
