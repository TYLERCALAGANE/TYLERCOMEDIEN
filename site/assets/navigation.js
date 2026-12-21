(() => {
  const app = document.querySelector(".portfolio-app");
  const main = document.querySelector("#contenu");
  const vues = [...document.querySelectorAll("[data-vue]")];
  const projets = [...document.querySelectorAll(".screen-grid .collection")];
  const nav = document.querySelector(".rubriques-nav");
  const menuToggle = document.querySelector(".rubriques-toggle");
  const filtres = document.querySelector(".filtres");
  if (!app || !main || !nav || !vues.length) return;

  const ecran = new Set(projets.map(projet => projet.id));
  const rubrique = new Map(vues.map(vue => [vue.id, vue]));
  let precedent;

  function afficherMenu(ouvert) {
    app.classList.toggle("mobile-menu-open", ouvert);
    menuToggle?.setAttribute("aria-expanded", String(ouvert));
  }

  function ouvrir() {
    const ancre = location.hash.slice(1) === "face-camera" ? "performeur" : location.hash.slice(1);
    const filtre = ecran.has(ancre) ? ancre : null;
    const id = filtre ? "a-lecran" : rubrique.has(ancre) ? ancre : "accueil";

    // Un lecteur vidéo quitte sa lecture lorsque sa rubrique se ferme.
    if (precedent && precedent !== id) {
      for (const media of rubrique.get(precedent).querySelectorAll("video")) media.pause();
    }
    for (const vue of vues) {
      vue.hidden = vue.id !== id;
    }
    for (const lien of nav.querySelectorAll("a")) {
      if (lien.hash === "#" + id) lien.setAttribute("aria-current", "page");
      else lien.removeAttribute("aria-current");
    }
    for (const projet of projets) projet.hidden = Boolean(filtre && projet.id !== filtre);
    for (const lien of filtres.querySelectorAll("a")) {
      if (lien.hash === "#" + (filtre || "a-lecran")) lien.setAttribute("aria-current", "true");
      else lien.removeAttribute("aria-current");
    }
    const titre = rubrique.get(id).querySelector("h1, h2");
    document.title = id === "accueil"
      ? "Tyler Calagane | Comédien & performeur"
      : titre.textContent + " | Tyler Calagane";
    app.dataset.rubrique = id;
    afficherMenu(false);
    if (precedent !== undefined) {
      rubrique.get(id).scrollTop = 0;
      titre.setAttribute("tabindex", "-1");
      titre.focus({ preventScroll: true });
    }
    precedent = id;
  }

  app.classList.add("navigation-active");
  ouvrir();
  menuToggle?.addEventListener("click", () => afficherMenu(!app.classList.contains("mobile-menu-open")));
  nav.addEventListener("click", event => {
    if (app.classList.contains("mobile-menu-open") && event.target.closest("a[aria-current='page']")) {
      afficherMenu(false);
      menuToggle?.focus();
    }
  });
  window.addEventListener("hashchange", ouvrir);
  const qrSite = document.querySelector(".contact-qr");
  qrSite?.addEventListener("click", () => {
    const agrandi = qrSite.getAttribute("aria-pressed") === "false";
    qrSite.setAttribute("aria-pressed", String(agrandi));
    if (agrandi) qrSite.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  });
  const performances = document.querySelector("#performeur");
  if (performances) {
    const boutons = [...performances.querySelectorAll("[data-filtre]")];
    const fiches = [...performances.querySelectorAll(".fiche")];
    const vide = performances.querySelector(".filtre-vide");
    const medias = [...performances.querySelectorAll("[data-media-filtre]")];
    const diaporama = performances.querySelector(".slideshow-start");
    let categorie = "tout";
    let type = "image";
    function filtrer() {
      for (const fiche of fiches) {
        const categorieVisible = categorie === "tout" || fiche.dataset.sousCategorie === categorie;
        const elements = [...fiche.querySelectorAll("[data-type-media]")];
        for (const element of elements) element.hidden = element.dataset.typeMedia !== type;
        fiche.hidden = !categorieVisible || !elements.some(element => !element.hidden);
      }
      if (diaporama) diaporama.hidden = type !== "image" || !fiches.some(fiche => !fiche.hidden);
      vide.hidden = fiches.some(fiche => !fiche.hidden);
    }
    for (const bouton of boutons) bouton.addEventListener("click", () => {
      categorie = bouton.dataset.filtre;
      for (const choix of boutons) choix.setAttribute("aria-pressed", String(choix === bouton));
      filtrer();
    });
    for (const bouton of medias) bouton.addEventListener("click", () => {
      type = bouton.dataset.mediaFiltre;
      for (const choix of medias) choix.setAttribute("aria-pressed", String(choix === bouton));
      filtrer();
    });
    filtrer();
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && app.classList.contains("mobile-menu-open")) {
      afficherMenu(false);
      menuToggle?.focus();
      return;
    }
    if (event.key === "Escape" && !event.defaultPrevented && precedent !== "accueil" &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      location.hash = "accueil";
    }
  });
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    main.focus({ preventScroll: true });
  });
})();
