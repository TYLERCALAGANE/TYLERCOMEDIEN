import { ouvrirAcces } from "./contribution-acces.mjs";
import { getEntry, publishEntry, readAccess } from "./contribution-github.mjs";

const byId = id => document.getElementById(id);
const connexion = byId("connexion");
const activation = byId("activation");
const gestion = byId("gestion");
const quitter = byId("quitter");
const statut = byId("statut");
const select = byId("rubrique");
const liste = byId("liste-fiches");
const form = byId("fiche");
const apercu = byId("apercu-media");
const existant = byId("media-existant");
const retrait = byId("retrait");
const ajouter = byId("ajouter");
const retirer = byId("retirer");
const maxFile = 25 * 1024 * 1024;
const types = Object.freeze({ jpg: "image", jpeg: "image", png: "image", webp: "image",
  pdf: "pdf", mp4: "video", webm: "video" });
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

let rubriques = [];
let token = "";
let ouvert;
let blobUrl;
let busy = false;
let suivi = 0;

const message = value => { statut.textContent = value; };
const values = () => Object.fromEntries(new FormData(form));
const rubriqueActive = () => rubriques.find(rubrique => rubrique.id === select.value);

async function lireCatalogue() {
  const url = new URL("../catalogue.json", location.href);
  url.searchParams.set("v", String(Date.now()));
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Impossible de charger le catalogue.");
  return (await response.json()).rubriques;
}

function renderListe() {
  const fiches = rubriqueActive().fiches.filter(fiche => uuid.test(fiche.id));
  liste.replaceChildren();
  if (!fiches.length) {
    const item = liste.appendChild(document.createElement("li"));
    item.appendChild(document.createElement("span")).textContent = "Aucun média éditable dans cette rubrique.";
    return;
  }
  for (const fiche of fiches) {
    const item = liste.appendChild(document.createElement("li"));
    const edit = item.appendChild(document.createElement("button"));
    edit.type = "button";
    edit.textContent = fiche.titre;
    edit.addEventListener("click", () => ouvrirFiche(fiche.id));
  }
}

function setBusy(next) {
  busy = next;
  for (const control of gestion.querySelectorAll("button, select")) control.disabled = next;
  quitter.disabled = next;
}

function nettoyerApercu() {
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = undefined;
  apercu.replaceChildren();
  apercu.hidden = true;
}

function fermerFiche() {
  form.reset();
  form.hidden = true;
  retrait.hidden = true;
  existant.hidden = true;
  nettoyerApercu();
  ouvert = undefined;
}

function typeFichier(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!Object.hasOwn(types, ext)) throw new Error("Formats acceptés : JPEG, PNG, WebP, PDF, MP4 et WebM.");
  if (!file.size || file.size > maxFile) throw new Error("Choisis un fichier de 25 Mio maximum.");
  return { ext, type: types[ext] };
}

function choisirRubrique() {
  fermerFiche();
  const url = new URL(location.href);
  url.searchParams.set("rubrique", select.value);
  history.replaceState(null, "", url);
  renderListe();
}

function afficherFiche(id, version, fiche) {
  fermerFiche();
  ouvert = { id, version, fiche };
  byId("titre-fiche").textContent = version ? "Modifier la fiche" : "Ajouter un média";
  retirer.hidden = !version;
  for (const champ of ["titre", "description", "credit", "date"]) {
    form.elements[champ].value = fiche?.[champ] || "";
  }
  if (fiche?.medias?.length) {
    const media = fiche.medias[0];
    const lien = document.createElement("a");
    const source = media.type === "lien" ? new URL(media.source) :
      new URL("../medias/" + media.source.split("/").map(encodeURIComponent).join("/"), location.href);
    lien.textContent = "Consulter le média actuel";
    if (source.protocol === "https:" || source.origin === location.origin) lien.href = source.href;
    lien.target = "_blank";
    lien.rel = "noopener noreferrer";
    existant.replaceChildren(lien);
    existant.hidden = false;
  }
  form.hidden = false;
  byId("titre-fiche").focus();
}

async function ouvrirFiche(id) {
  if (busy) return;
  const rubrique = select.value;
  setBusy(true);
  try {
    const { version, fiche } = await getEntry(token, rubrique, id);
    afficherFiche(id, version, fiche);
    message("");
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
    default: return false;
  }
}

async function contenuFiche() {
  const champs = values();
  const titre = champs.titre.trim();
  if (!titre || !champs.accord) throw new Error("Renseigne le titre et confirme l’autorisation de diffusion.");
  const file = form.elements.fichier.files[0];
  const lien = champs.lien.trim();
  if (file && lien) throw new Error("Choisis un fichier ou un lien.");

  let upload;
  let medias = ouvert.fiche?.medias || [];
  if (lien) {
    const url = new URL(lien);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
      throw new Error("Le lien doit être une adresse HTTPS.");
    }
    medias = [{ type: "lien", source: url.href, libelle: "Voir le contenu" }];
  } else if (file) {
    const { type, ext } = typeFichier(file);
    if (!await formatValide(file, ext)) throw new Error("Le contenu ne correspond pas au format du fichier.");
    const source = `contributions/${ouvert.id}-${crypto.randomUUID()}.${ext}`;
    upload = { source, bytes: new Uint8Array(await file.arrayBuffer()) };
    medias = [{ type, source, libelle: titre }];
  }
  if (!medias.length) throw new Error("Ajoute un fichier ou un lien.");
  return { upload, fiche: { titre, description: champs.description.trim(),
    credit: champs.credit.trim(), date: champs.date, medias } };
}

async function attendrePublication(rubrique, id, version) {
  const generation = ++suivi;
  for (let essai = 0; essai < 10; essai++) {
    await new Promise(resolve => setTimeout(resolve, 7500));
    if (generation !== suivi) return;
    try {
      const catalogue = await lireCatalogue();
      if (generation !== suivi) return;
      const publication = catalogue.find(item => item.id === rubrique)?.fiches.find(item => item.id === id);
      if ((publication?.version || null) === version) {
        message(version ? "La fiche est en ligne." : "La fiche a été retirée du portfolio.");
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
  const rubrique = rubriqueActive();
  const { id, version } = ouvert;
  setBusy(true);
  message(suppression ? "Retrait en cours…" : "Envoi vers GitHub…");
  try {
    const contenu = suppression ? {} : await contenuFiche();
    const misAJour = await publishEntry(token, { rubrique: rubrique.id, id, version, ...contenu });
    rubrique.fiches = rubrique.fiches.filter(fiche => fiche.id !== id);
    if (!suppression) rubrique.fiches.unshift({ ...contenu.fiche, id, version: misAJour.version });
    fermerFiche();
    renderListe();
    message("Modification enregistrée. Mise en ligne en cours…");
    attendrePublication(rubrique.id, id, misAJour.version);
  } catch (problem) {
    message(problem.message || "La modification a échoué. Vérifie la connexion et réessaie.");
  } finally {
    setBusy(false);
    if (form.hidden) ajouter.focus();
  }
}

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
    select.replaceChildren(...rubriques.map(item => new Option(item.titre, item.id)));
    if (rubriques.some(item => item.id === ancre)) select.value = ancre;
    connexion.reset();
    connexion.hidden = true;
    quitter.hidden = false;
    gestion.hidden = false;
    renderListe();
    message("");
    select.focus();
  } catch (problem) {
    message(problem.message);
  } finally {
    button.disabled = false;
  }
});

quitter.addEventListener("click", () => {
  token = "";
  suivi++;
  fermerFiche();
  gestion.hidden = true;
  quitter.hidden = true;
  connexion.hidden = false;
  connexion.elements.code.focus();
  message("Session fermée.");
});
select.addEventListener("change", choisirRubrique);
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
  nettoyerApercu();
  const file = form.elements.fichier.files[0];
  if (!file) return;
  try {
    const { type } = typeFichier(file);
    if (type !== "pdf") {
      const element = document.createElement(type === "video" ? "video" : "img");
      blobUrl = URL.createObjectURL(file);
      element.src = blobUrl;
      if (type === "video") {
        element.controls = true;
        element.playsInline = true;
      } else {
        element.alt = "Aperçu de l’image choisie";
      }
      apercu.replaceChildren(element);
      apercu.hidden = false;
    }
    message("");
  } catch (problem) {
    message(problem.message);
    form.elements.fichier.value = "";
  }
});

readAccess().then(acces => {
  connexion.hidden = !acces;
  activation.hidden = Boolean(acces);
  message(acces ? "" : "L’édition sera disponible après la première activation.");
}).catch(problem => message(problem.message || "Impossible de vérifier l’accès. Recharge la page."));
