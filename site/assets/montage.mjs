import { MAX_MP4, estVideo, horloge, secondes, reglage } from "./reglages-montage.mjs";

const taille = n => (n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " Mo";
const id = nom => document.getElementById("montage-" + nom);
export function installerMontage(joindre) {
  const cadre = document.getElementById("montage");
  const source = id("source"), lecteur = id("lecteur"), image = id("image");
  const panneau = id("reglages"), lancer = id("lancer"), lire = id("lire");
  const travail = id("travail"), progression = travail.querySelector("progress");
  const resultat = id("resultat"), sortie = resultat.querySelector("video"), lien = resultat.querySelector("a");
  const bande = cadre.querySelector(".montage-selection div");
  const curseur = nom => document.getElementById("curseur-" + nom);
  const marquer = nom => document.getElementById("marquer-" + nom);
  let worker, fichier, extrait, infos, url, urlSortie, urlImage, timer, attente, lectureFin;
  let sansLecture = false, encodage = false;

  function statut(message, erreur = false) {
    id("etat").textContent = message;
    id("etat").toggleAttribute("data-erreur", erreur);
  }
  function arreterLecture() {
    lecteur.pause();
    lectureFin = undefined;
    lire.textContent = "Lire la sélection";
  }
  function viderSortie() {
    resultat.hidden = true;
    if (!extrait) return;
    sortie.pause();
    sortie.removeAttribute("src");
    sortie.load();
    lien.removeAttribute("href");
    URL.revokeObjectURL(urlSortie);
    extrait = urlSortie = undefined;
    statut("");
  }
  function arreter() {
    clearTimeout(timer);
    clearTimeout(attente);
    worker?.terminate();
    worker = undefined;
    travail.hidden = true;
    source.disabled = encodage = panneau.disabled = false;
  }
  function vider() {
    arreter();
    arreterLecture();
    viderSortie();
    lecteur.onloadedmetadata = lecteur.onerror = null;
    lecteur.removeAttribute("src");
    lecteur.load();
    image.removeAttribute("src");
    if (url) URL.revokeObjectURL(url);
    if (urlImage) URL.revokeObjectURL(urlImage);
    fichier = infos = url = urlImage = undefined;
    panneau.hidden = image.hidden = lecteur.hidden = id("sans-lecture").hidden = true;
    id("info").textContent = "";
    statut("");
  }
  function nettoyer() {
    vider();
    source.value = "";
  }
  function modeImages(actif) {
    sansLecture = actif;
    lecteur.hidden = lire.hidden = marquer("debut").hidden = marquer("fin").hidden = actif;
    id("sans-lecture").hidden = !actif;
    if (actif && infos) demanderImage(0);
  }
  function demanderImage(temps) {
    clearTimeout(timer);
    timer = setTimeout(() => worker?.postMessage({ type: "image", temps }), 220);
  }
  function intervalle() {
    const debut = secondes(id("debut").value), fin = secondes(id("fin").value);
    if (!infos || !Number.isFinite(debut) || !Number.isFinite(fin) || debut < 0 ||
        fin <= debut || fin > infos.duree + 0.001) throw new Error("Vérifie les deux temps. La fin doit suivre le début et rester dans la vidéo.");
    const options = reglage(fin - debut, Boolean(infos.son));
    return { debut, fin, options };
  }
  function actualiser(nom) {
    arreterLecture();
    viderSortie();
    const debut = secondes(id("debut").value), fin = secondes(id("fin").value);
    if (Number.isFinite(debut)) curseur("debut").value = debut;
    if (Number.isFinite(fin)) curseur("fin").value = fin;
    const valide = debut >= 0 && fin > debut && fin <= infos.duree + 0.001;
    bande.style.marginLeft = valide ? debut / infos.duree * 100 + "%" : "0";
    bande.style.width = valide ? (fin - debut) / infos.duree * 100 + "%" : "0";
    try {
      const { options } = intervalle();
      id("budget").textContent = "Durée " + horloge(fin - debut) + " · " +
        Math.min(options.bord, Math.max(infos.largeur, infos.hauteur)) + " px maximum sur le grand côté · " +
        options.debit.toLocaleString("fr-FR") + " kbit/s vidéo" +
        (options.bord < 960 ? ". Raccourcis l’extrait pour une meilleure définition." : "");
      lancer.disabled = lire.disabled = false;
      statut("");
    } catch (e) {
      id("budget").textContent = e.message;
      lancer.disabled = lire.disabled = true;
    }
    const temps = nom && secondes(id(nom).value);
    if (Number.isFinite(temps) && temps >= 0 && temps <= infos.duree + 0.001) {
      if (sansLecture) demanderImage(temps);
      else if (lecteur.readyState) lecteur.currentTime = Math.min(temps, infos.duree);
    }
  }
  function entier() {
    id("debut").value = horloge(0);
    id("fin").value = horloge(infos.duree);
    actualiser("debut");
  }
  function erreur(message) {
    arreter();
    statut(message, true);
    if (fichier) {
      id("stop").textContent = "Recharger le moteur";
      travail.hidden = false;
      progression.hidden = true;
      panneau.disabled = true;
    }
  }
  function recevoir({ data }) {
    switch (data.type) {
      case "pret":
        clearTimeout(attente);
        infos = data;
        travail.hidden = true;
        panneau.hidden = false;
        if (lecteur.readyState && !lecteur.videoWidth) modeImages(true);
        id("info").textContent = fichier.name + " · " + taille(fichier.size) + " · " + horloge(data.duree) +
          " · " + data.largeur + " × " + data.hauteur + (data.son ? "" : " · sans son");
        for (const nom of ["debut", "fin"]) curseur(nom).max = data.duree;
        entier();
        break;
      case "image":
        if (urlImage) URL.revokeObjectURL(urlImage);
        image.src = urlImage = URL.createObjectURL(new Blob([data.image], { type: "image/jpeg" }));
        image.hidden = false;
        break;
      case "sans-image":
        image.hidden = true;
        break;
      case "progression":
        progression.value = data.pourcent;
        statut((data.essai > 1 ? "Ajustement de la taille" : "Compression en cours") + " · " + data.pourcent + " %");
        break;
      case "termine":
        if (!data.octets?.length || data.octets.length > MAX_MP4) return erreur("La taille du MP4 est invalide.");
        travail.hidden = true;
        panneau.disabled = source.disabled = encodage = false;
        extrait = new File([data.octets], fichier.name.replace(/\.[^.]+$/, "") + "-extrait.mp4", { type: "video/mp4" });
        sortie.src = lien.href = urlSortie = URL.createObjectURL(extrait);
        lien.download = extrait.name;
        resultat.hidden = false;
        statut("MP4 prêt · " + taille(extrait.size) + " · " + horloge(data.duree) + " · " + data.largeur + " × " + data.hauteur);
        resultat.scrollIntoView({ block: "nearest" });
        break;
      case "erreur":
        erreur(data.message);
    }
  }
  function charger(original, reperes) {
    vider();
    if (!original) return;
    if (!estVideo(original) || !original.size) return statut("Choisis un fichier vidéo valide.", true);
    fichier = original;
    modeImages(false);
    lecteur.onerror = () => modeImages(true);
    lecteur.onloadedmetadata = () => { if (!lecteur.videoWidth) modeImages(true); };
    lecteur.src = url = URL.createObjectURL(original);
    id("info").textContent = original.name + " · " + taille(original.size);
    statut("Analyse locale… Au premier usage, le moteur vidéo doit être téléchargé.");
    travail.hidden = progression.hidden = false;
    progression.removeAttribute("value");
    id("stop").textContent = "Interrompre";
    try {
      const actif = worker = new Worker(new URL("./montage-worker.js", import.meta.url));
      actif.onmessage = event => {
        if (worker !== actif) return;
        recevoir(event);
        if (event.data.type === "pret" && reperes) {
          id("debut").value = reperes[0];
          id("fin").value = reperes[1];
          actualiser("debut");
        }
      };
      actif.onerror = () => { if (worker === actif) erreur("Moteur inaccessible. Vérifie la connexion et réessaie."); };
      actif.postMessage({ type: "ouvrir", fichier });
      attente = setTimeout(() => erreur("L’analyse prend trop de temps. Vérifie la connexion et réessaie."), 150000);
    } catch { erreur("Le navigateur ne permet pas de lancer l’encodeur."); }
  }
  source.onchange = () => charger(source.files[0]);
  for (const nom of ["debut", "fin"]) {
    id(nom).oninput = () => actualiser(nom);
    curseur(nom).oninput = () => {
      id(nom).value = horloge(Number(curseur(nom).value));
      actualiser(nom);
    };
    marquer(nom).onclick = () => {
      id(nom).value = horloge(lecteur.currentTime);
      actualiser(nom);
    };
  }
  id("tout").onclick = entier;
  lire.onclick = async () => {
    if (lectureFin !== undefined) return arreterLecture();
    const { debut, fin } = intervalle();
    lecteur.currentTime = debut;
    lectureFin = fin;
    lire.textContent = "Arrêter la lecture";
    try { await lecteur.play(); } catch { arreterLecture(); modeImages(true); }
  };
  lecteur.ontimeupdate = () => { if (lecteur.currentTime >= lectureFin) arreterLecture(); };
  lecteur.onended = arreterLecture;
  lecteur.onplay = () => sortie.pause();
  sortie.onplay = arreterLecture;
  lancer.onclick = () => {
    if (!worker || encodage) return;
    const { debut, fin } = intervalle();
    arreterLecture();
    viderSortie();
    clearTimeout(timer);
    panneau.disabled = source.disabled = encodage = true;
    travail.hidden = progression.hidden = false;
    progression.value = 0;
    statut("Préparation du MP4…");
    worker.postMessage({ type: "convertir", debut, fin });
    travail.scrollIntoView({ block: "nearest" });
  };
  id("stop").onclick = () => {
    if (!worker) return charger(fichier, infos && [id("debut").value, id("fin").value]);
    arreterLecture();
    erreur("Traitement interrompu. L’original est intact.");
  };
  id("joindre").onclick = () => {
    if (extrait && extrait.size <= MAX_MP4) {
      joindre(extrait);
      cadre.close();
    }
  };
  id("fermer").onclick = () => cadre.close();
  cadre.onclose = () => { if (!cadre.open) nettoyer(); };
  return {
    ouvrir(original, depuisFiche) {
      nettoyer();
      id("joindre").hidden = !depuisFiche;
      cadre.showModal();
      cadre.scrollTop = 0;
      charger(original);
    },
    fermer() { if (cadre.open) cadre.close(); nettoyer(); },
  };
}
