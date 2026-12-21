(() => {
  "use strict";
  const cle = "tyler-audience-v1";
  const compteur = "7338546570";
  const choix = document.getElementById("audience-dialogue");
  const bouton = document.getElementById("audience-reglages");
  if (!choix || !bouton) return;

  const stockage = [() => localStorage, () => sessionStorage];
  function lireChoix() {
    for (const obtenir of stockage) {
      try {
        const valeur = JSON.parse(obtenir().getItem(cle));
        if (valeur && ["oui", "non"].includes(valeur.choix) &&
            Date.now() - valeur.date < 180 * 86400000) return valeur.choix;
      } catch { /* Le refus reste possible sans stockage. */ }
    }
    return null;
  }
  function enregistrerChoix(valeur) {
    for (const obtenir of stockage) {
      try { obtenir().setItem(cle, JSON.stringify({ choix: valeur, date: Date.now() })); }
      catch { /* Rien n'empêche la navigation. */ }
    }
  }

  let accord = lireChoix() === "oui";
  let script;
  let pret = false;
  let file = [];
  let rubrique = "";
  let secondes = 0;
  let dernier = performance.now();
  let dernierDiapo = 0;
  let dureeDiapo = 0;
  let etatsVideo = new WeakMap();
  const rubriques = new Set(["accueil", "a-propos", "a-lecran", "performeur", "book-photo", "presse", "contact", "livre-d-or", "coulisses"]);
  const visible = () => document.visibilityState === "visible";
  const rubriqueActive = () => document.body.dataset.rubrique || "accueil";

  function evenement(nom) {
    if (!accord || !/^[a-z0-9-]{1,32}$/.test(nom)) return;
    if (pret && typeof window.s4u?.event === "function") {
      try { window.s4u.event(nom); } catch { /* Statistiques facultatives. */ }
    } else if (file.length < 40) file.push(nom);
  }
  function seuils(avant, apres, niveaux, prefixe) {
    for (const niveau of niveaux) if (avant < niveau && apres >= niveau) evenement(prefixe + niveau + "s");
  }
  function actualiserRubrique() {
    if (!accord) return;
    const nouvelle = rubriqueActive();
    if (rubrique === nouvelle || !rubriques.has(nouvelle)) return;
    rubrique = nouvelle;
    secondes = 0;
    dernier = performance.now();
    evenement("rubrique-" + rubrique);
  }
  // Les seuils comptent uniquement le temps de présence dans un onglet visible.
  // Une fenêtre visible n'implique pas que le visiteur regarde effectivement l'écran.
  function actualiserTemps() {
    const maintenant = performance.now();
    const delta = Math.min(2, Math.max(0, (maintenant - dernier) / 1000));
    dernier = maintenant;
    if (!accord || !visible()) return;
    if (rubriques.has(rubrique)) {
      const precedent = secondes;
      secondes += delta;
      seuils(precedent, secondes, [15, 60, 180], "rubrique-" + rubrique + "-");
    }
    const diapo = document.querySelector(".slideshow:not([hidden])");
    if (diapo) {
      const precedent = dureeDiapo;
      dureeDiapo += delta;
      seuils(precedent, dureeDiapo, [15, 60, 180], "diaporama-");
    } else dureeDiapo = 0;
  }
  function demarrer() {
    if (!accord || script) return;
    actualiserRubrique();
    script = document.createElement("script");
    script.src = "https://www.stats4u.net/s4u.js";
    script.dataset.id = compteur;
    script.dataset.style = "981";
    script.dataset.private = "true";
    script.async = true;
    script.addEventListener("load", () => {
      if (!accord) return;
      pret = true;
      const attente = file;
      file = [];
      for (const nom of attente) evenement(nom);
    });
    script.addEventListener("error", () => { file = []; });
    document.head.append(script);
  }

  bouton.hidden = false;
  choix.hidden = lireChoix() !== null;
  bouton.addEventListener("click", () => {
    choix.hidden = !choix.hidden;
    bouton.setAttribute("aria-expanded", String(!choix.hidden));
  });
  function afficherChoix(valeur) {
    enregistrerChoix(valeur);
    choix.hidden = true;
    bouton.setAttribute("aria-expanded", "false");
    accord = valeur === "oui";
    if (accord) demarrer();
    else {
      file = [];
      pret = false;
      etatsVideo = new WeakMap();
      // Supprimer le script ne suffit pas à arrêter ses timers : recharger sans le script.
      if (script) location.reload();
    }
  }
  choix.querySelector("[data-audience-oui]").addEventListener("click", () => afficherChoix("oui"));
  choix.querySelector("[data-audience-non]").addEventListener("click", () => afficherChoix("non"));
  bouton.setAttribute("aria-expanded", String(!choix.hidden));
  window.addEventListener("storage", event => {
    if (event.key === cle && accord && lireChoix() !== "oui") location.reload();
  });
  window.addEventListener("hashchange", actualiserRubrique);
  document.addEventListener("visibilitychange", () => {
    dernier = performance.now();
    for (const media of document.querySelectorAll("video")) {
      const etat = etatsVideo.get(media);
      if (etat) { etat.horloge = dernier; etat.position = media.currentTime; }
    }
    if (visible()) actualiserRubrique();
  });
  setInterval(actualiserTemps, 1000);

  function videoDe(event) {
    return event.target instanceof HTMLVideoElement ? event.target : null;
  }
  document.addEventListener("playing", event => {
    const video = videoDe(event);
    if (!accord || !video || !video.closest("[data-vue]")) return;
    let etat = etatsVideo.get(video);
    if (!etat) {
      etat = { secondes: 0, horloge: 0, position: 0 };
      etatsVideo.set(video, etat);
      evenement("video-lecture");
    }
    etat.horloge = performance.now();
    etat.position = video.currentTime;
  }, true);
  document.addEventListener("timeupdate", event => {
    const video = videoDe(event);
    const etat = video && etatsVideo.get(video);
    if (!accord || !etat) return;
    const temps = performance.now();
    const deltaPosition = video.currentTime - etat.position;
    const deltaTemps = (temps - etat.horloge) / 1000;
    if (visible() && !video.paused && !video.seeking && deltaPosition > 0 &&
        deltaTemps > 0 && deltaTemps < 2 && deltaPosition < 2 * Math.max(1, video.playbackRate)) {
      const precedent = etat.secondes;
      etat.secondes += Math.min(deltaTemps, deltaPosition / Math.max(0.1, video.playbackRate));
      seuils(precedent, etat.secondes, [10, 30, 60, 180], "video-lecture-");
    }
    etat.horloge = temps;
    etat.position = video.currentTime;
  }, true);
  for (const type of ["pause", "seeking", "waiting"]) document.addEventListener(type, event => {
    const video = videoDe(event);
    const etat = video && etatsVideo.get(video);
    if (etat) etat.horloge = 0;
  }, true);
  document.addEventListener("ended", event => {
    const video = videoDe(event);
    if (!accord || !video || !etatsVideo.has(video)) return;
    evenement("video-fin");
    etatsVideo.delete(video);
  }, true);

  function photoManuelle() {
    evenement("photo-navigation-manuelle");
  }
  document.addEventListener("click", event => {
    if (!accord || !(event.target instanceof Element)) return;
    const cible = event.target;
    if (cible.closest(".slideshow-start")) {
      dernierDiapo = performance.now();
      dureeDiapo = 0;
      evenement("diaporama-ouverture");
    } else if (cible.closest(".slideshow-previous, .slideshow-following")) photoManuelle();
    else if (cible.closest("[data-pdf-zoom]")) evenement("presse-pdf-zoom");
    else if (cible.closest("[data-scan-zoom]")) evenement("presse-scan-zoom");
    else if (cible.closest("a.presse-scan")) evenement("presse-scan-ouverture");
    else if (cible.closest(".presse-pdf-commandes a")) evenement("presse-pdf-ouverture");
    else if (cible.closest("#presse [data-type-media='lien'] a")) evenement("presse-lien-externe");
  });
  document.addEventListener("keydown", event => {
    if (accord && ["ArrowLeft", "ArrowRight"].includes(event.key) &&
        document.querySelector(".slideshow:not([hidden])") && performance.now() - dernierDiapo > 100) photoManuelle();
  });
  if (accord) demarrer();
})();
