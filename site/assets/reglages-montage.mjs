// Budget en octets décimaux. Le formulaire conserve sa limite historique de 25 Mio.
export const MAX_MP4 = 25_000_000;
export const estVideo = fichier => /\.(mov|avi|mkv|m4v|mp4|webm|ogv)$/i.test(fichier?.name || "");
export function secondes(texte) {
  const champs = texte.trim().replace(",", ".").split(":");
  if (champs.length > 3 || !champs.every((s, i) =>
    (i === champs.length - 1 ? /^\d+(\.\d{1,3})?$/ : /^\d+$/).test(s) && (!i || Number(s) < 60))) return NaN;
  return champs.reduce((v, s) => v * 60 + Number(s), 0);
}
export function horloge(s) {
  const ms = Math.round(s * 1000);
  const deux = v => String(v).padStart(2, "0");
  const fraction = String(ms % 1000).padStart(3, "0").replace(/0+$/, "");
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map(deux).join(":") + (fraction ? "," + fraction : "");
}
export function reglage(duree, son = true, facteur = 1) {
  if (!Number.isFinite(duree) || duree <= 0) throw new Error("Choisis un début avant la fin de l’extrait.");
  const budget = Math.floor(MAX_MP4 * 8 * 0.95 * facteur / duree / 1000);
  const audio = son ? (budget >= 1100 ? 128 : budget >= 500 ? 96 : 64) : 0;
  const debit = Math.min(12000, budget - audio);
  if (debit < 100) throw new Error("Extrait trop long pour 25 Mo. Rapproche les repères de début et de fin.");
  const bord = debit >= 3800 ? 1920 : debit >= 1650 ? 1280 : debit >= 850 ? 960 :
    debit >= 460 ? 720 : debit >= 260 ? 540 : 426;
  return { debit, audio, bord };
}
export function commande(source, debut, duree, options) {
  const { debit, audio, bord } = options;
  // Conserver l’orientation et le cadrage, sans agrandir une petite source.
  const echelle = "scale=w='min(" + bord + ",iw)':h='min(" + bord +
    ",ih)':force_original_aspect_ratio=decrease:force_divisible_by=2:out_range=tv";
  return ["-hide_banner", "-loglevel", "error", "-ss", debut.toFixed(3), "-i", source,
    "-t", duree.toFixed(3), "-map", "0:V:0", "-map_metadata", "-1", "-map_chapters", "-1",
    "-vf", echelle, "-fpsmax", "30", "-c:v", "libx264", "-threads", "1", "-preset", "veryfast",
    "-pix_fmt", "yuv420p", "-color_range", "tv", "-b:v", debit + "k",
    "-maxrate", Math.ceil(debit * 1.25) + "k", "-bufsize", debit * 2 + "k",
    ...(audio ? ["-map", "0:a:0", "-c:a", "aac", "-b:a", audio + "k", "-ac", "2", "-ar", "48000"] : ["-an"]),
    "-movflags", "+faststart", "/extrait.mp4"];
}
