// La capture sert uniquement d’affiche : le lecteur public conserve sa position initiale.
export function installerVignette(champ) {
  const video = champ.querySelector("video");
  const minutes = champ.querySelector('[name="vignette_minutes"]');
  const secondes = champ.querySelector('[name="vignette_secondes"]');
  const choisir = champ.querySelector("button");
  const image = champ.querySelector("img");
  const statut = champ.querySelector('[role="status"]');
  let generation = 0;
  let capture;
  let imageUrl;
  let actif = false;
  let enCours;
  let controleur;
  let origine;

  const tempsSaisi = () => {
    if (minutes.value === "" && secondes.value === "") return null;
    if (!minutes.checkValidity() || !secondes.checkValidity()) {
      throw new Error("Indique des minutes positives et des secondes entre 0 et 59,99.");
    }
    return Number(minutes.value || 0) * 60 + Number(secondes.value || 0);
  };
  function remplirTemps(temps) {
    minutes.value = Math.floor(temps / 60);
    secondes.value = (temps % 60).toFixed(2).replace(/\.?0+$/, "");
    if (!secondes.value) secondes.value = "0";
  }
  function attendre(evenement, signal) {
    return new Promise((resolve, reject) => {
      const terminer = erreur => {
        clearTimeout(delai);
        video.removeEventListener(evenement, succes);
        video.removeEventListener("error", echec);
        signal.removeEventListener("abort", annuler);
        erreur ? reject(erreur) : resolve();
      };
      const succes = () => terminer();
      const echec = () => terminer(new Error("Cette vidéo ne peut pas être décodée dans ce navigateur."));
      const annuler = () => terminer(new DOMException("Capture annulée", "AbortError"));
      const delai = setTimeout(() => terminer(new Error("La vidéo met trop de temps à charger. Réessaie la capture.")), 30000);
      video.addEventListener(evenement, succes, { once: true });
      video.addEventListener("error", echec, { once: true });
      signal.addEventListener("abort", annuler, { once: true });
      if (signal.aborted) annuler();
      else if (video.error) echec();
    });
  }
  async function prendreImage(temps) {
    temps = Math.round(temps * 100) / 100;
    const version = generation;
    controleur?.abort();
    const signal = (controleur = new AbortController()).signal;
    choisir.disabled = true;
    statut.textContent = "Capture de la vignette…";
    try {
      video.preload = "auto";
      if (video.readyState < 1) await attendre("loadedmetadata", signal);
      if (!Number.isFinite(temps) || temps < 0 || !Number.isFinite(video.duration) || temps >= video.duration) {
        throw new Error("Choisis un moment situé avant la fin de la vidéo.");
      }
      video.pause();
      if (Math.abs(video.currentTime - temps) > 0.001) {
        const pret = attendre("seeked", signal);
        video.currentTime = temps;
        await pret;
      }
      if (video.readyState < 2) await attendre("loadeddata", signal);
      if (signal.aborted || version !== generation) return;
      const canvas = document.createElement("canvas");
      const ratio = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
      canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (signal.aborted || version !== generation) return;
      if (!blob) throw new Error("Impossible de créer la vignette. Réessaie avec un autre moment.");
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = URL.createObjectURL(blob);
      image.src = imageUrl;
      image.hidden = false;
      capture = { blob, secondes: temps };
      remplirTemps(temps);
      statut.textContent = "Vignette choisie. La vidéo publique démarrera depuis le début.";
    } catch (problem) {
      if (problem.name !== "AbortError" && version === generation) {
        statut.textContent = problem.message || "Impossible de capturer cette image.";
        throw problem;
      }
    } finally {
      if (version === generation && !signal.aborted) choisir.disabled = false;
    }
  }
  function lancer(temps) {
    const travail = prendreImage(temps);
    enCours = travail;
    // L’erreur reste visible dans le formulaire et sera revérifiée avant publication.
    travail.catch(() => {}).finally(() => { if (enCours === travail) enCours = undefined; });
    return travail;
  }
  choisir.addEventListener("click", () => lancer(video.currentTime));
  for (const input of [minutes, secondes]) input.addEventListener("change", () => {
    try {
      const temps = tempsSaisi();
      if (temps !== null) lancer(temps);
    } catch (problem) { statut.textContent = problem.message; }
  });
  video.addEventListener("error", () => {
    if (actif) statut.textContent = "Vidéo illisible dans ce navigateur. Essaie une vidéo MP4 compatible ou un autre navigateur.";
  });

  function vider() {
    generation++;
    controleur?.abort();
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = undefined;
    image.removeAttribute("src");
    image.hidden = true;
    minutes.value = secondes.value = "";
    capture = enCours = origine = undefined;
    actif = false;
    champ.hidden = true;
    minutes.disabled = secondes.disabled = true;
  }
  return {
    vider,
    charger(source, media = {}) {
      vider();
      actif = true;
      champ.hidden = false;
      minutes.disabled = secondes.disabled = choisir.disabled = false;
      origine = media;
      video.preload = "metadata";
      video.src = source;
      if (media.vignette) {
        image.src = new URL("../medias/" + media.vignette.split("/").map(encodeURIComponent).join("/"), location.href).href;
        image.hidden = false;
        if (Number.isFinite(media.vignette_secondes)) remplirTemps(media.vignette_secondes);
      } else if (media.afficheAutomatique) {
        image.src = media.afficheAutomatique;
        image.hidden = false;
      }
      statut.textContent = media.vignette || media.afficheAutomatique ? "Vignette actuelle. Tu peux choisir une nouvelle image." :
        "Indique un moment ou parcours la vidéo, puis utilise l’image affichée.";
    },
    async preparer() {
      if (!actif) return null;
      if (enCours) await enCours;
      const temps = tempsSaisi();
      if (temps !== null && temps !== capture?.secondes &&
          (capture || !origine?.vignette || temps !== origine.vignette_secondes)) {
        await lancer(temps);
      }
      return capture;
    },
  };
}
