// Un worker par fichier. WORKERFS lit à la demande les blocs du fichier local.
let moteur, chemin, infos, reglages;
const envoyer = (type, donnees = {}) => self.postMessage({ type, ...donnees });
function analyser(fichier) {
  moteur.reset();
  moteur.ffprobe("-v", "error", "-show_entries",
    "format=duration:stream=codec_type,codec_name,duration,width,height:stream_disposition=attached_pic",
    "-of", "json", "-o", "/analyse.json", fichier);
  // En 0.12.10, ffprobe renvoie parfois -1 malgré une analyse valide.
  if (!moteur.FS.analyzePath("/analyse.json").exists) throw new Error("Impossible de lire la vidéo. Vérifie le format du fichier.");
  const json = moteur.FS.readFile("/analyse.json", { encoding: "utf8" });
  moteur.FS.unlink("/analyse.json");
  const { format, streams = [] } = JSON.parse(json);
  const video = streams.find(p => p.codec_type === "video" && !p.disposition?.attached_pic);
  const audio = streams.find(p => p.codec_type === "audio");
  const duree = Number(video?.duration) || Number(format?.duration);
  if (!video || !Number.isFinite(duree) || duree <= 0) throw new Error("La durée de la vidéo est introuvable.");
  return { duree, largeur: video.width, hauteur: video.height, codec: video.codec_name, son: audio?.codec_name };
}
async function ouvrir(fichier) {
  reglages = await import("./reglages-montage.mjs");
  if (!reglages.estVideo(fichier) || !fichier.size) throw new Error("Choisis une vidéo valide.");
  const url = new URL("moteur-video/ffmpeg-core.js", self.location.href);
  const wasmURL = new URL("ffmpeg-core.wasm", url).href;
  importScripts(url.href);
  moteur = await self.createFFmpegCore({ mainScriptUrlOrBlob: url.href + "#" + btoa(JSON.stringify({ wasmURL })) });
  const nom = "source." + fichier.name.split(".").pop().toLowerCase();
  moteur.FS.mkdir("/media-local");
  moteur.FS.mount(moteur.FS.filesystems.WORKERFS, { blobs: [{ name: nom, data: fichier }] }, "/media-local");
  chemin = "/media-local/" + nom;
  infos = analyser(chemin);
  envoyer("pret", infos);
}
function extraireImage(temps) {
  moteur.reset();
  const code = moteur.exec("-v", "error", "-ss", String(Math.max(0, Math.min(temps, infos.duree - 0.15))),
    "-i", chemin, "-map", "0:V:0", "-frames:v", "1", "-vf",
    "scale=640:640:force_original_aspect_ratio=decrease", "-q:v", "4", "/image.jpg");
  if (code !== 0 || !moteur.FS.analyzePath("/image.jpg").exists) return envoyer("sans-image");
  const image = moteur.FS.readFile("/image.jpg");
  moteur.FS.unlink("/image.jpg");
  self.postMessage({ type: "image", image, temps }, [image.buffer]);
}
function convertir(debut, fin) {
  if (!(debut >= 0 && fin <= infos.duree + 0.001 && fin > debut)) throw new Error("Intervalle invalide.");
  const duree = fin - debut;
  let facteur = 1;
  for (let essai = 1; essai <= 3; essai++) {
    const options = reglages.reglage(duree, Boolean(infos.son), facteur);
    let dernier = -1;
    moteur.reset();
    moteur.setProgress(({ time }) => {
      const pourcent = Math.max(0, Math.min(99, Math.floor(time / 10000 / duree)));
      if (pourcent > dernier) envoyer("progression", { essai, pourcent: dernier = pourcent });
    });
    envoyer("progression", { essai, pourcent: 0 });
    const code = moteur.exec(...reglages.commande(chemin, debut, duree, options));
    moteur.setProgress(() => {});
    if (code !== 0) throw new Error("Échec de l’encodage. Essaie un extrait plus court ou un ordinateur.");
    const taille = moteur.FS.stat("/extrait.mp4").size;
    if (taille > reglages.MAX_MP4) {
      moteur.FS.unlink("/extrait.mp4");
      facteur *= 0.95 * reglages.MAX_MP4 / taille;
      continue;
    }
    const controle = analyser("/extrait.mp4");
    if (!taille || controle.codec !== "h264" || (infos.son && controle.son !== "aac") ||
        Math.abs(controle.duree - duree) > Math.max(0.25, Math.min(1, duree * 0.01))) {
      throw new Error("L’extrait est incomplet ou illisible. Modifie légèrement les repères et réessaie.");
    }
    const octets = moteur.FS.readFile("/extrait.mp4");
    moteur.FS.unlink("/extrait.mp4");
    self.postMessage({ type: "termine", octets, ...controle }, [octets.buffer]);
    return;
  }
  throw new Error("Impossible de respecter 25 Mo sans réduire davantage la qualité. Raccourcis l’extrait.");
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "ouvrir") await ouvrir(data.fichier);
    if (data.type === "image") extraireImage(data.temps);
    if (data.type === "convertir") convertir(data.debut, data.fin);
  } catch (erreur) {
    if (data.type === "image") return envoyer("sans-image");
    envoyer("erreur", { message: erreur.name === "Error" && !/abort|memory|fetch|wasm/i.test(erreur.message) ?
      erreur.message : "Le moteur vidéo est indisponible. Recharge la page ou essaie sur ordinateur." });
  }
};
