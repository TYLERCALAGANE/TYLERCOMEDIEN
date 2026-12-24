import { installerMontage } from "./montage.mjs";
import { estVideo, MAX_MP4 } from "./reglages-montage.mjs";
import { ouvrirAcces } from "./contribution-acces.mjs";
import { getEntry, publishEntry, publishOrder, readAccess } from "./contribution-github.mjs?v=3";
import { installerVignette } from "./vignette-video.mjs?v=2";

const byId = id => document.getElementById(id);
const connexion = byId("connexion");
const activation = byId("activation");
const gestion = byId("gestion");
const navigationEdition = byId("edition-navigation");
const boutonContenus = byId("ouvrir-contenus");
const boutonStatistiques = byId("ouvrir-statistiques");
const tableauStatistiques = byId("statistiques");
const boutonOutils = byId("ouvrir-outils");
const panneauOutils = byId("outils");
const quitter = byId("quitter");
const statut = byId("statut");
const select = byId("rubrique");
const liste = byId("liste-fiches");
const form = byId("fiche");
const selectFiche = form.elements.rubrique;
const selectSousCategorie = form.elements.sous_categorie;
const apercu = byId("apercu-media");
const existant = byId("media-existant");
const retrait = byId("retrait");
const ajouter = byId("ajouter");
const retirer = byId("retirer");
const apercuRaw = byId("champ-apercu-raw");
const classer = byId("classer");
const commandesOrdre = byId("ordre-commandes");
const enregistrerOrdre = byId("ordre-enregistrer");
const annulerOrdre = byId("ordre-annuler");
const statutOrdre = byId("ordre-statut");
const vignetteVideo = installerVignette(byId("champ-vignette-video"));
const maxFile = 25 * 1024 * 1024;
const types = Object.freeze({
  jpg: "image", jpeg: "image", png: "image", webp: "image",
  heic: "fichier", heif: "fichier", dng: "fichier", cr2: "fichier",
  cr3: "fichier", nef: "fichier", arw: "fichier", raf: "fichier",
  orf: "fichier", rw2: "fichier", pdf: "pdf", mp4: "video",
  webm: "video", mov: "fichier", m4v: "fichier", ogv: "fichier",
  avi: "fichier", mkv: "fichier",
});
const formatsAEncoder = new Set(["mov", "m4v", "ogv", "avi", "mkv"]);
const aEncoder = media => media.type === "fichier" && formatsAEncoder.has(media.source.split(".").pop().toLowerCase());
const rawFormats = new Set(["dng", "cr2", "cr3", "nef", "arw", "raf", "orf", "rw2"]);
const imageFormats = new Set(["jpg", "jpeg", "png", "webp"]);
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

let rubriques = [];
let token = "";
let ouvert;
let blobUrl;
let extraitJoint;
const fichierChoisi = () => extraitJoint || form.elements.fichier.files[0];
function oublierExtrait() {
  extraitJoint = undefined;
  byId("extrait-joint").textContent = "";
  byId("retirer-extrait").hidden = true;
}
const montage = installerMontage(extrait => {
  form.elements.fichier.value = "";
  form.elements.lien.value = "";
  extraitJoint = extrait;
  byId("retirer-extrait").hidden = false;
  byId("extrait-joint").textContent = extrait.name + " · " +
    (extrait.size / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " Mo";
  afficherFichier();
});
byId("retirer-extrait").onclick = () => { oublierExtrait(); afficherFichier(); };
byId("monter-video").onclick = () => {
  const fichier = fichierChoisi();
  montage.ouvrir(estVideo(fichier) ? fichier : null, true);
};
byId("outil-video").onclick = () => montage.ouvrir(null, false);
let busy = false;
let suivi = 0;
let brouillonOrdre = null;
let initialiserPeriode;
let accesStatistiques;
let periodeInitialisee = false;
let ouvertureStatistiques = false;

const message = value => { statut.textContent = value; };
const values = () => ({
  titre: form.elements.titre.value,
  description: form.elements.description.value,
  credit: form.elements.credit.value,
  date: form.elements.date.value,
  etoiles: form.querySelector('input[name="etoiles"]:checked')?.value || "",
  lien: form.elements.lien.value,
  accord: form.elements.accord.checked,
  sous_categorie: selectSousCategorie.value,
});
const rubriqueActive = () => rubriques.find(rubrique => rubrique.id === select.value);
function rubriqueFiche() { return rubriques.find(rubrique => rubrique.id === selectFiche.value); }

function optionsRubriques() {
  const groupes = new Map();
  for (const rubrique of rubriques) {
    const categorie = rubrique.categorie || rubrique.titre;
    if (!groupes.has(categorie)) groupes.set(categorie, []);
    groupes.get(categorie).push(rubrique);
  }
  const options = () => [...groupes].map(([categorie, items]) => {
    const groupe = document.createElement("optgroup");
    groupe.label = categorie;
    groupe.append(...items.map(item => new Option(item.titre, item.id)));
    return groupe;
  });
  select.replaceChildren(...options());
  selectFiche.replaceChildren(...options());
}

function remplirSousCategories(value = "") {
  const items = rubriqueFiche()?.sous_categories || [];
  const champ = byId("champ-sous-rubrique");
  champ.hidden = !items.length;
  selectSousCategorie.disabled = !items.length;
  selectSousCategorie.replaceChildren(new Option("Choisir une sous-rubrique", ""),
    ...items.map(item => new Option(item.titre, item.id)));
  selectSousCategorie.value = value;
  const livre = rubriqueFiche()?.id === "livre-d-or";
  byId("champ-etoiles").hidden = !livre;
  byId("libelle-titre").firstChild.textContent = livre ? "Nom ou signature " : "Titre ";
  byId("libelle-description").firstChild.textContent = livre ? "Message " : "Description (facultative) ";
  form.elements.description.required = livre;
  form.elements.description.placeholder = livre ? "Un mot à partager sur le parcours de Tyler" : "Quelques mots pour situer ce contenu";
  for (const element of form.querySelectorAll(".media-only")) element.hidden = livre;
  if (livre) {
    oublierExtrait();
    form.elements.fichier.value = "";
    form.elements.lien.value = "";
    form.elements.apercu.value = "";
    nettoyerApercu();
    vignetteVideo.vider();
  }
}

function nomSousCategorie(rubrique, fiche) {
  return rubrique.sous_categories?.find(item => item.id === fiche.sous_categorie)?.titre || "";
}

function libelleLien(url) {
  const hote = url.hostname.toLowerCase().replace(/^www\./, "");
  if (hote === "tiktok.com" || hote.endsWith(".tiktok.com")) return "Voir sur TikTok";
  if (hote === "instagram.com") return "Voir sur Instagram";
  if (hote === "youtube.com" || hote === "youtu.be" || hote === "m.youtube.com") return "Voir sur YouTube";
  if (hote === "vimeo.com" || hote === "player.vimeo.com") return "Voir sur Vimeo";
  if (hote === "facebook.com" || hote === "m.facebook.com") return "Voir sur Facebook";
  return "Voir le contenu";
}

async function lireCatalogue() {
  const url = new URL("../catalogue.json", location.href);
  url.searchParams.set("v", String(Date.now()));
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Impossible de charger le catalogue.");
  return (await response.json()).rubriques;
}

function renderListe() {
  const rubrique = rubriqueActive();
  const fiches = rubrique.fiches.filter(fiche => uuid.test(fiche.id));
  classer.hidden = Boolean(brouillonOrdre) || rubrique.id === "livre-d-or" || fiches.length < 2;
  if (brouillonOrdre) {
    liste.replaceChildren(...brouillonOrdre.map((fiche, index) => ligneClassement(fiche, index, rubrique)));
    enregistrerOrdre.disabled = busy || !ordreModifie();
    return;
  }
  liste.replaceChildren();
  if (!fiches.length) {
    const item = liste.appendChild(document.createElement("li"));
    item.appendChild(document.createElement("span")).textContent = "Aucun contenu ajouté dans cette rubrique.";
    return;
  }
  for (const fiche of fiches) {
    const item = liste.appendChild(document.createElement("li"));
    const edit = item.appendChild(document.createElement("button"));
    edit.type = "button";
    edit.textContent = fiche.titre;
    const sousCategorie = nomSousCategorie(rubrique, fiche);
    if (sousCategorie) {
      const indication = item.appendChild(document.createElement("small"));
      indication.textContent = sousCategorie;
    }
    edit.addEventListener("click", () => ouvrirFiche(fiche.id));
  }
}

function ordreModifie() {
  const courant = rubriqueActive().fiches.filter(fiche => uuid.test(fiche.id));
  return brouillonOrdre?.some((fiche, index) => fiche.id !== courant[index].id) ?? false;
}

function ligneClassement(fiche, index, rubrique) {
  const ligne = document.createElement("li");
  ligne.className = "edition-ordre-fiche";
  ligne.dataset.fiche = fiche.id;
  const libelle = ligne.appendChild(document.createElement("div"));
  libelle.appendChild(document.createElement("strong")).textContent = fiche.titre;
  const sousCategorie = nomSousCategorie(rubrique, fiche);
  if (sousCategorie) libelle.appendChild(document.createElement("small")).textContent = sousCategorie;

  const commandes = ligne.appendChild(document.createElement("div"));
  commandes.className = "edition-ordre-position";
  const position = document.createElement("select");
  position.setAttribute("aria-label", `Position de « ${fiche.titre} »`);
  position.append(...brouillonOrdre.map((_, numero) => new Option(String(numero + 1), String(numero))));
  position.value = String(index);
  position.addEventListener("change", () => deplacerFiche(index, Number(position.value), "select"));

  for (const [sens, symbole, libelle] of [[-1, "↑", "Monter"], [1, "↓", "Descendre"]]) {
    const bouton = commandes.appendChild(document.createElement("button"));
    const destination = index + sens;
    bouton.type = "button";
    bouton.textContent = symbole;
    bouton.dataset.sens = sens;
    bouton.setAttribute("aria-label", `${libelle} « ${fiche.titre} »`);
    const borne = destination < 0 || destination >= brouillonOrdre.length;
    bouton.toggleAttribute("data-ordre-borne", borne);
    bouton.disabled = busy || borne;
    bouton.addEventListener("click", () => deplacerFiche(index, destination, `[data-sens="${sens}"]`));
  }
  commandes.append(position);
  return ligne;
}

function deplacerFiche(depart, arrivee, commande) {
  if (busy || depart === arrivee || arrivee < 0 || arrivee >= brouillonOrdre.length) return;
  const [fiche] = brouillonOrdre.splice(depart, 1);
  brouillonOrdre.splice(arrivee, 0, fiche);
  renderListe();
  statutOrdre.textContent = `« ${fiche.titre} » est en position ${arrivee + 1} sur ${brouillonOrdre.length}.`;
  const ligne = liste.querySelector(`[data-fiche="${fiche.id}"]`);
  (ligne.querySelector(`${commande}:not(:disabled)`) || ligne.querySelector("select")).focus();
}

function afficherClassement(actif) {
  brouillonOrdre = actif ? rubriqueActive().fiches.filter(fiche => uuid.test(fiche.id)) : null;
  commandesOrdre.hidden = !actif;
  ajouter.hidden = actif;
  gestion.classList.toggle("edition-classement", actif);
  byId("titre-liste").textContent = actif ? `Ordre de publication · ${rubriqueActive().titre}` : "Contenus publiés";
  statutOrdre.textContent = "";
  renderListe();
  setBusy(busy);
}

function trierFiches(rubrique) {
  if (rubrique.id === "livre-d-or") return;
  const positions = new Map((rubrique.ordre || []).map((id, index) => [id, index]));
  const rang = fiche => positions.get(fiche.id) ?? positions.size;
  rubrique.fiches.sort((a, b) => rang(a) - rang(b) ||
    (b.date || "").localeCompare(a.date || "") || a.id.localeCompare(b.id));
}

function setBusy(next) {
  busy = next;
  for (const control of gestion.querySelectorAll("button, select")) {
    control.disabled = next || control.hasAttribute("data-ordre-borne");
  }
  classer.disabled = next || !form.hidden;
  select.disabled = next || Boolean(brouillonOrdre);
  enregistrerOrdre.disabled = next || !ordreModifie();
  selectSousCategorie.disabled = next || !(rubriqueFiche()?.sous_categories?.length);
  quitter.disabled = next || Boolean(brouillonOrdre);
  boutonStatistiques.disabled = next || ouvertureStatistiques;
  boutonOutils.disabled = next;
}

function nettoyerApercu() {
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = undefined;
  apercu.replaceChildren();
  apercu.hidden = true;
}

function fermerFiche() {
  oublierExtrait();
  montage.fermer();
  vignetteVideo.vider();
  form.reset();
  form.hidden = true;
  retrait.hidden = true;
  existant.hidden = true;
  nettoyerApercu();
  apercuRaw.hidden = true;
  ouvert = undefined;
  classer.disabled = busy;
}

function typeFichier(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!Object.hasOwn(types, ext)) throw new Error("Format non pris en charge. Consulte la liste sous le choix du fichier.");
  if (!file.size) throw new Error(`${file.name} est vide.`);
  if (estVideo(file) && file.size > MAX_MP4) throw new Error("Prépare cette vidéo avec l’outil de montage avant de publier.");
  if (file.size > maxFile) throw new Error(`${file.name} dépasse 25 Mio. Utilise un lien HTTPS pour un fichier plus lourd.`);
  return { ext, type: types[ext], raw: rawFormats.has(ext) };
}

function choisirRubrique() {
  fermerFiche();
  const url = new URL(location.href);
  url.searchParams.set("rubrique", select.value);
  history.replaceState(null, "", url);
  renderListe();
}

function afficherFiche(id, version, fiche, mediasPublies = []) {
  fermerFiche();
  ouvert = { id, version, fiche, mediasPublies, origine: select.value };
  byId("titre-fiche").textContent = version ? "Modifier le contenu" : "Ajouter un contenu";
  retirer.hidden = !version;
  selectFiche.value = select.value;
  remplirSousCategories(fiche?.sous_categorie || "");
  for (const champ of ["titre", "description", "credit", "date"]) {
    form.elements[champ].value = fiche?.[champ] || "";
  }
  const note = form.querySelector(`input[name="etoiles"][value="${fiche?.etoiles || ""}"]`);
  if (note) note.checked = true;
  if (fiche?.medias?.length) {
    existant.replaceChildren(...fiche.medias.map(media => {
      const lien = document.createElement("a");
      const source = media.type === "lien" ? new URL(media.source) :
        new URL("../medias/" + media.source.split("/").map(encodeURIComponent).join("/"), location.href);
      lien.textContent = media.libelle || "Consulter le média actuel";
      if (source.protocol === "https:" || source.origin === location.origin) lien.href = source.href;
      lien.target = "_blank";
      lien.rel = "noopener noreferrer";
      return lien;
    }));
    existant.hidden = false;
  }
  form.hidden = false;
  classer.disabled = true;
  actualiserVideo();
  byId("titre-fiche").focus();
}

function actualiserVideo() {
  vignetteVideo.vider();
  if (form.elements.lien.value.trim()) return;
  const file = fichierChoisi();
  if (file) {
    if (types[file.name.split(".").pop().toLowerCase()] === "video") {
      vignetteVideo.charger(blobUrl);
    }
  } else {
    const media = ouvert?.fiche?.medias?.find(item => item.type === "video" || aEncoder(item));
    if (!media) return;
    if (media.type === "video") {
      vignetteVideo.charger(new URL("../medias/" + media.source.split("/").map(encodeURIComponent).join("/"), location.href).href, media);
    } else {
      const publie = ouvert.mediasPublies.find(item => item.source === media.source);
      if (/^videos-encodees\/[a-f0-9]{64}\.mp4$/.test(publie?.lecture_mp4 || "")) {
        const afficheAutomatique = /^videos-encodees\/[a-f0-9]{64}\.jpg$/.test(publie.affiche_mp4 || "") ?
          new URL("../" + publie.affiche_mp4, location.href).href : undefined;
        vignetteVideo.charger(new URL("../" + publie.lecture_mp4, location.href).href, { ...media, afficheAutomatique });
      }
    }
  }
}

async function ouvrirFiche(id) {
  if (busy) return;
  const rubrique = select.value;
  setBusy(true);
  try {
    const { version, fiche } = await getEntry(token, rubrique, id);
    let publie = rubriqueActive().fiches.find(item => item.id === id && item.version === version);
    if (fiche.medias?.some(aEncoder) && !publie?.medias?.some(item => item.lecture_mp4)) {
      try {
        const catalogue = await lireCatalogue();
        publie = catalogue.find(item => item.id === rubrique)?.fiches.find(item => item.id === id && item.version === version);
      } catch { /* La fiche reste modifiable même sans la copie publiée. */ }
    }
    afficherFiche(id, version, fiche, publie?.medias || []);
    message(fiche.medias?.some(aEncoder) && !publie?.medias?.some(item => item.lecture_mp4) ?
      "La copie MP4 de cette vidéo n’est pas encore disponible. Réessaie après la publication." : "");
  } catch (problem) {
    message(problem.message || "Impossible d’ouvrir cette fiche.");
  } finally {
    setBusy(false);
  }
}

async function formatValide(file, ext) {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (pattern, offset = 0) => pattern.every((byte, index) => byte === bytes[offset + index]);
  const ascii = (value, offset = 0) => starts(Array.from(value, char => char.charCodeAt(0)), offset);
  switch (ext) {
    case "jpg":
    case "jpeg": return starts([0xff, 0xd8, 0xff]);
    case "png": return starts([137, 80, 78, 71, 13, 10, 26, 10]);
    case "webp": return ascii("RIFF") && ascii("WEBP", 8);
    case "pdf": return ascii("%PDF-");
    case "mp4": return ascii("ftyp", 4);
    case "webm": return starts([0x1a, 0x45, 0xdf, 0xa3]);
    case "mov": return ["ftyp", "moov", "mdat", "wide", "free", "skip"].some(atom => ascii(atom, 4));
    case "m4v":
    case "cr3":
    case "heic":
    case "heif": return ascii("ftyp", 4);
    case "avi": return ascii("RIFF") && ascii("AVI ", 8);
    case "mkv": return starts([0x1a, 0x45, 0xdf, 0xa3]);
    case "ogv": return ascii("OggS");
    case "raf": return ascii("FUJIFILMCCD-RAW");
    case "cr2": return (ascii("II") || ascii("MM")) && ascii("CR", 8);
    case "dng":
    case "nef":
    case "arw": return (ascii("II") && starts([42, 0], 2)) ||
      (ascii("MM") && starts([0, 42], 2));
    case "orf": return ascii("IIRO") || ascii("MMOR");
    case "rw2": return starts([73, 73, 85, 0]);
    default: return false;
  }
}

async function contenuFiche(champs) {
  const rubrique = rubriqueFiche();
  if (!rubrique) throw new Error("Choisis une rubrique.");
  const sousCategories = rubrique.sous_categories || [];
  if (sousCategories.length && !sousCategories.some(item => item.id === champs.sous_categorie)) {
    throw new Error("Choisis la sous-rubrique de ce contenu.");
  }
  const titre = champs.titre.trim();
  if (!titre || !champs.accord) throw new Error("Renseigne le titre et confirme l’autorisation de diffusion.");
  const file = fichierChoisi();
  const compagnon = form.elements.apercu.files[0];
  const lien = champs.lien.trim();
  if (file && lien) throw new Error("Choisis un fichier ou un lien, pas les deux.");
  if (compagnon && (!file || !rawFormats.has(file.name.split(".").pop().toLowerCase()))) {
    throw new Error("L’aperçu JPEG s’ajoute uniquement à une photo RAW.");
  }

  const uploads = [];
  let medias = ouvert.fiche?.medias || [];
  if (lien) {
    const url = new URL(lien);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
      throw new Error("Le lien doit être une adresse HTTPS.");
    }
    medias = [{ type: "lien", source: url.href, libelle: libelleLien(url) }];
  } else if (file) {
    const { type, ext, raw } = typeFichier(file);
    if (!await formatValide(file, ext)) throw new Error("Le contenu ne correspond pas au format du fichier.");
    const source = `contributions/${ouvert.id}-${crypto.randomUUID()}.${ext}`;
    uploads.push({ source, bytes: new Uint8Array(await file.arrayBuffer()) });
    medias = [{ type, source, libelle: type === "fichier" ? `Télécharger ${file.name}` : titre }];
    if (raw && compagnon) {
      const { ext: apercuExt } = typeFichier(compagnon);
      if (!imageFormats.has(apercuExt) || !await formatValide(compagnon, apercuExt)) {
        throw new Error("L’aperçu du RAW doit être un JPEG, PNG ou WebP valide.");
      }
      const apercuSource = `contributions/${ouvert.id}-${crypto.randomUUID()}.${apercuExt}`;
      uploads.push({ source: apercuSource, bytes: new Uint8Array(await compagnon.arrayBuffer()) });
      medias.unshift({ type: "image", source: apercuSource, libelle: titre });
    }
  }
  if (rubrique.id === "livre-d-or") {
    if (!champs.description.trim()) throw new Error("Renseigne le message du Livre d’Or.");
    if (file || lien || compagnon) throw new Error("Le Livre d’Or accueille des messages sans média.");
    if (champs.etoiles && !/^[0-5]$/.test(champs.etoiles)) throw new Error("Choisis une note de 1 à 5 étoiles.");
    medias = [];
  } else if (!medias.length) throw new Error("Ajoute un fichier ou un lien.");
  const videoIndex = medias.findIndex(media => media.type === "video" || aEncoder(media));
  if (videoIndex !== -1) {
    const vignette = await vignetteVideo.preparer();
    if (vignette) {
      const source = `contributions/${ouvert.id}-${crypto.randomUUID()}.jpg`;
      uploads.push({ source, bytes: new Uint8Array(await vignette.blob.arrayBuffer()) });
      medias = medias.map((media, index) => index === videoIndex ?
        { ...media, vignette: source, vignette_secondes: vignette.secondes } : media);
    }
  }
  return { rubrique: rubrique.id, uploads, fiche: { titre, description: champs.description.trim(),
    credit: champs.credit.trim(), date: champs.date,
    ...(rubrique.id === "livre-d-or" && /^[1-5]$/.test(champs.etoiles) ? { etoiles: Number(champs.etoiles) } : {}),
    ...(rubrique.id === "livre-d-or" && ouvert.fiche?.origine === "ancien-site" ?
      { origine: "ancien-site", ordre_archive: ouvert.fiche.ordre_archive } : {}),
    ...(sousCategories.length ? { sous_categorie: champs.sous_categorie } : {}), medias } };
}

async function attendrePublication(verifier, confirmation, tentatives = 10) {
  const generation = ++suivi;
  for (let essai = 0; essai < tentatives; essai++) {
    await new Promise(resolve => setTimeout(resolve, 7500));
    if (generation !== suivi) return;
    try {
      const catalogue = await lireCatalogue();
      if (generation !== suivi) return;
      const resultat = verifier(catalogue);
      if (resultat) {
        message(typeof resultat === "string" ? resultat : confirmation);
        return;
      }
    } catch {
      // Un chargement transitoirement indisponible sera retenté.
    }
  }
  if (generation === suivi) message("Modification enregistrée sur GitHub. Vérifie sa mise en ligne dans le portfolio.");
}

async function modifierFiche(suppression) {
  if (busy || !ouvert) return;
  const { id, version, origine } = ouvert;
  const champs = suppression ? null : values();
  setBusy(true);
  message(suppression ? "Retrait en cours…" : "Envoi vers GitHub…");
  try {
    const contenu = suppression ? { rubrique: origine } : await contenuFiche(champs);
    const misAJour = await publishEntry(token, { origine, id, version, ...contenu });
    for (const rubrique of rubriques) rubrique.fiches = rubrique.fiches.filter(fiche => fiche.id !== id);
    if (!suppression) {
      const rubrique = rubriques.find(item => item.id === contenu.rubrique);
      rubrique.fiches.unshift({ ...contenu.fiche, id, version: misAJour.version });
      trierFiches(rubrique);
      select.value = contenu.rubrique;
      const url = new URL(location.href);
      url.searchParams.set("rubrique", select.value);
      history.replaceState(null, "", url);
    }
    fermerFiche();
    renderListe();
    message(!suppression && contenu.fiche.medias.some(aEncoder) ?
      "Modification enregistrée. Encodage MP4 et mise en ligne en cours…" :
      "Modification enregistrée. Mise en ligne en cours…");
    attendrePublication(catalogue => {
      const fiche = catalogue.find(item => item.id === contenu.rubrique)?.fiches.find(item => item.id === id);
      if ((fiche?.version || null) !== misAJour.version) return false;
      if (fiche && !suppression) {
        const rubrique = rubriques.find(item => item.id === contenu.rubrique);
        const index = rubrique.fiches.findIndex(item => item.id === id && item.version === fiche.version);
        if (index !== -1) rubrique.fiches[index] = fiche;
        if (fiche.medias.some(aEncoder)) {
          return fiche.medias.filter(aEncoder).every(item => item.lecture_mp4) ?
            "La vidéo convertie en MP4 est en ligne. Tu peux maintenant modifier sa vignette." :
            "La fiche est en ligne, mais l’encodage MP4 a échoué. L’original reste proposé en téléchargement.";
        }
      }
      return true;
    }, suppression ? "La fiche a été retirée du portfolio." : "La fiche est en ligne.",
    !suppression && contenu.fiche.medias.some(aEncoder) ? 40 : 10);
  } catch (problem) {
    message(problem.message || "La modification a échoué. Vérifie la connexion et réessaie.");
  } finally {
    setBusy(false);
    if (form.hidden) ajouter.focus();
  }
}

classer.addEventListener("click", () => {
  if (busy || !form.hidden) return;
  suivi++;
  message("");
  afficherClassement(true);
  byId("titre-liste").focus();
});

annulerOrdre.addEventListener("click", () => {
  afficherClassement(false);
  classer.focus();
});

enregistrerOrdre.addEventListener("click", async () => {
  if (busy || !ordreModifie()) return;
  const rubrique = rubriqueActive();
  const ids = brouillonOrdre.map(fiche => fiche.id);
  setBusy(true);
  statutOrdre.textContent = "Enregistrement de l’ordre…";
  try {
    const version = await publishOrder(token, { rubrique: rubrique.id, ids, version: rubrique.ordre_version ?? null });
    rubrique.ordre = ids;
    rubrique.ordre_version = version;
    trierFiches(rubrique);
    afficherClassement(false);
    message("Ordre enregistré. Mise en ligne en cours…");
    attendrePublication(catalogue =>
      catalogue.find(item => item.id === rubrique.id)?.ordre_version === version,
    "Le nouvel ordre est en ligne.");
  } catch (problem) {
    statutOrdre.textContent = problem.message || "Impossible d’enregistrer l’ordre. Réessaie.";
  } finally {
    setBusy(false);
    (brouillonOrdre ? enregistrerOrdre : classer).focus();
  }
});

function afficherEspace(panneau) {
  gestion.hidden = panneau !== gestion;
  tableauStatistiques.hidden = panneau !== tableauStatistiques;
  panneauOutils.hidden = panneau !== panneauOutils;
  boutonContenus.setAttribute("aria-pressed", String(!gestion.hidden));
  boutonStatistiques.setAttribute("aria-pressed", String(!tableauStatistiques.hidden));
  boutonOutils.setAttribute("aria-pressed", String(!panneauOutils.hidden));
  if (panneau === gestion) select.focus();
  else byId(panneau.getAttribute("aria-labelledby")).focus();
}

boutonContenus.addEventListener("click", () => {
  if (token && gestion.hidden) afficherEspace(gestion);
});
boutonOutils.addEventListener("click", () => {
  if (token && !busy && panneauOutils.hidden) afficherEspace(panneauOutils);
});
boutonStatistiques.addEventListener("click", async () => {
  if (!token || !tableauStatistiques.hidden || busy || ouvertureStatistiques) return;
  const session = suivi;
  const panneauPrecedent = gestion.hidden ? panneauOutils : gestion;
  ouvertureStatistiques = true;
  boutonStatistiques.disabled = true;
  try {
    if (!initialiserPeriode) {
      const [{ installerStatistiques }, { installerAccesStatistiques }] = await Promise.all([
        import("./statistiques.mjs?v=2"), import("./statistiques-acces.mjs?v=3"),
      ]);
      if (session !== suivi) return;
      accesStatistiques = installerAccesStatistiques(tableauStatistiques, () => token);
      initialiserPeriode = installerStatistiques(tableauStatistiques, (debut, fin) => accesStatistiques.selectionner(debut, fin));
    }
    if (session !== suivi || panneauPrecedent.hidden || busy) return;
    if (!periodeInitialisee) {
      initialiserPeriode();
      periodeInitialisee = true;
      void accesStatistiques.charger();
    }
    afficherEspace(tableauStatistiques);
  } catch {
    if (session === suivi) message("Impossible d’ouvrir les statistiques. Recharge la page et réessaie.");
  } finally {
    ouvertureStatistiques = false;
    boutonStatistiques.disabled = busy;
  }
});

connexion.addEventListener("submit", async event => {
  event.preventDefault();
  const button = connexion.querySelector("button");
  const code = connexion.elements.code.value.trim();
  button.disabled = true;
  message("Ouverture de l’espace…");
  try {
    const [acces, catalogue] = await Promise.all([readAccess(), lireCatalogue()]);
    if (!acces) throw new Error("L’espace Tyler doit d’abord être activé.");
    token = await ouvrirAcces(acces.value, code);
    rubriques = catalogue;
    const ancre = new URL(location.href).searchParams.get("rubrique");
    optionsRubriques();
    if (rubriques.some(item => item.id === ancre)) select.value = ancre;
    connexion.reset();
    connexion.hidden = true;
    quitter.hidden = false;
    renderListe();
    message("");
    navigationEdition.hidden = false;
    afficherEspace(gestion);
  } catch (problem) {
    message(problem.message);
  } finally {
    button.disabled = false;
  }
});

quitter.addEventListener("click", () => {
  token = "";
  accesStatistiques?.vider();
  periodeInitialisee = false;
  suivi++;
  fermerFiche();
  gestion.hidden = true;
  navigationEdition.hidden = true;
  tableauStatistiques.hidden = true;
  panneauOutils.hidden = true;
  quitter.hidden = true;
  connexion.hidden = false;
  connexion.elements.code.focus();
  message("Session fermée.");
});
select.addEventListener("change", choisirRubrique);
selectFiche.addEventListener("change", () => remplirSousCategories());
ajouter.addEventListener("click", () => afficherFiche(crypto.randomUUID(), "", null));
byId("annuler").addEventListener("click", () => { fermerFiche(); ajouter.focus(); });
retirer.addEventListener("click", () => {
  retrait.hidden = false;
  byId("annuler-retrait").focus();
});
byId("annuler-retrait").addEventListener("click", () => { retrait.hidden = true; retirer.focus(); });
byId("confirmer-retrait").addEventListener("click", () => modifierFiche(true));
form.addEventListener("submit", event => { event.preventDefault(); modifierFiche(false); });
form.elements.fichier.addEventListener("change", () => {
  oublierExtrait();
  const original = form.elements.fichier.files[0];
  if (estVideo(original) && original.size > MAX_MP4) {
    // Ne jamais laisser le gros original dans le formulaire de publication.
    form.elements.fichier.value = "";
    afficherFichier();
    montage.ouvrir(original, true);
    return;
  }
  afficherFichier();
});
function afficherFichier() {
  vignetteVideo.vider();
  nettoyerApercu();
  form.elements.apercu.value = "";
  apercuRaw.hidden = true;
  const file = fichierChoisi();
  if (!file) { actualiserVideo(); return; }
  try {
    const { type, raw, ext } = typeFichier(file);
    apercuRaw.hidden = !raw;
    if (type === "video") {
      blobUrl = URL.createObjectURL(file);
      actualiserVideo();
    } else if (type === "image") {
      const element = document.createElement("img");
      blobUrl = URL.createObjectURL(file);
      element.src = blobUrl;
      element.alt = "Aperçu de l’image choisie";
      apercu.replaceChildren(element);
      apercu.hidden = false;
    } else if (type === "fichier") {
      message(formatsAEncoder.has(ext) ?
        "Vidéo choisie. Elle sera automatiquement convertie en MP4 après publication. Tu pourras ensuite choisir sa vignette." :
        raw ? "RAW choisi. Ajoute si possible son aperçu JPEG pour l’afficher dans le portfolio." :
        "Ce format sera proposé en téléchargement.");
      return;
    }
    message("");
  } catch (problem) {
    message(problem.message);
    form.elements.fichier.value = "";
    oublierExtrait();
  }
}
form.elements.apercu.addEventListener("change", () => {
  nettoyerApercu();
  const file = form.elements.apercu.files[0];
  if (!file) return;
  try {
    const { ext } = typeFichier(file);
    if (!imageFormats.has(ext)) throw new Error("Choisis un aperçu JPEG, PNG ou WebP.");
    const image = document.createElement("img");
    blobUrl = URL.createObjectURL(file);
    image.src = blobUrl;
    image.alt = "Aperçu de la photo RAW";
    apercu.replaceChildren(image);
    apercu.hidden = false;
    message("");
  } catch (problem) {
    message(problem.message);
    form.elements.apercu.value = "";
  }
});
form.elements.lien.addEventListener("change", actualiserVideo);

readAccess().then(acces => {
  connexion.hidden = !acces;
  activation.hidden = Boolean(acces);
  message(acces ? "" : "L’édition sera disponible après la première activation.");
}).catch(problem => message(problem.message || "Impossible de vérifier l’accès. Recharge la page."));
