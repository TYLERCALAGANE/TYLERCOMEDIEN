import { installerSynthese } from "./synthese.mjs?v=2";
import { encodeBase64, readStatsAccess, saveStatsAccess } from "./contribution-github.mjs?v=3";

const compteur = "7338546570";
const encodeur = new TextEncoder();
const contexte = encodeur.encode("TYLERCALAGANE/TYLERCOMEDIEN:statistiques:v1");
const decoder = valeur => Uint8Array.from(atob(valeur), caractere => caractere.charCodeAt(0));

export function lienStatistiques(valeur) {
  let adresse;
  try { adresse = new URL(valeur.trim()); } catch { throw new Error("Colle le lien de gestion privé fourni par Stats4U."); }
  const cle = adresse.searchParams.get("t");
  if (adresse.protocol !== "https:" || !["www.stats4u.net", "stats4u.net"].includes(adresse.hostname) ||
      adresse.username || adresse.password || adresse.port ||
      !new RegExp("^/(?:[a-z]{2}/)?live/" + compteur + "/?$").test(adresse.pathname) ||
      !cle || !/^[A-Za-z0-9_-]{16,256}$/.test(cle)) {
    throw new Error("Ce lien ne correspond pas au compteur privé du portfolio.");
  }
  const propre = new URL("https://www.stats4u.net/fr/live/" + compteur);
  propre.searchParams.set("t", cle);
  return propre;
}

async function cleChiffrement(token, sel) {
  const materiau = await crypto.subtle.importKey("raw", encodeur.encode(token), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: sel, info: contexte },
    materiau, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function chiffrerLien(token, valeur) {
  const lien = lienStatistiques(valeur).href;
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cle = await cleChiffrement(token, sel);
  const chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: contexte }, cle, encodeur.encode(lien));
  return { version: 1, salt: encodeBase64(sel), iv: encodeBase64(iv), data: encodeBase64(new Uint8Array(chiffre)) };
}

export async function ouvrirLien(token, config) {
  try {
    if (config?.version !== 1 || typeof config.data !== "string" || config.data.length > 1024) throw new Error();
    const sel = decoder(config.salt), iv = decoder(config.iv);
    if (sel.length !== 16 || iv.length !== 12) throw new Error();
    const cle = await cleChiffrement(token, sel);
    const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: contexte }, cle, decoder(config.data));
    return lienStatistiques(new TextDecoder().decode(clair));
  } catch {
    throw new Error("Le lien privé doit être reconfiguré (accès renouvelé ou lien illisible).");
  }
}

export function rapportStatistiques(lien, rapport, debut, fin) {
  if (!["", "visitors", "geo", "technology", "sources", "pages", "goals"].includes(rapport)) throw new Error("Rapport inconnu.");
  const adresse = lienStatistiques(lien.href);
  if (rapport) adresse.pathname += "/" + rapport;
  adresse.searchParams.set("von", debut);
  adresse.searchParams.set("bis", fin);
  return adresse;
}

// Aucun secret n'est affiché ni sauvegardé en clair dans le dépôt.
// Le lien est disponible après ouverture de l'Espace Tyler, sur les deux appareils.
export function installerAccesStatistiques(tableau, obtenirToken) {
  const bilan = installerSynthese(tableau, obtenirToken);
  const form = tableau.querySelector("#statistiques-acces");
  const input = form.elements.lien;
  const titre = tableau.querySelector("#statistiques-etat");
  const liens = [...tableau.querySelectorAll("[data-rapport]")];
  const configurer = tableau.querySelector("#statistiques-configurer");
  const annuler = tableau.querySelector("#statistiques-annuler");
  const messages = tableau.querySelector("#statistiques-message");
  const sauvegarder = form.querySelector('button[type="submit"]');
  let session = 0, lien = null, fichier = null, plage = null;

  function actualiser() {
    for (const element of liens) {
      // Ne pas placer le lien propriétaire dans le DOM : construire la destination
      // uniquement pendant un clic authentifié.
      element.disabled = !lien || !plage;
    }
  }
  function vider() {
    bilan.vider();
    session++;
    lien = fichier = plage = null;
    form.reset();
    form.hidden = true;
    configurer.hidden = annuler.hidden = true;
    sauvegarder.disabled = false;
    messages.textContent = "";
    titre.textContent = "";
    actualiser();
  }
  function afficherConfiguration() {
    form.hidden = false;
    annuler.hidden = !lien;
    configurer.hidden = true;
  }
  async function charger() {
    void bilan.charger();
    const courant = ++session;
    const token = obtenirToken();
    if (!token) return;
    titre.textContent = "Vérification de l’accès aux rapports…";
    try {
      const sauvegarde = await readStatsAccess(token);
      if (courant !== session || token !== obtenirToken()) return;
      fichier = sauvegarde;
      if (fichier) {
        const ouvert = await ouvrirLien(token, fichier.value);
        if (courant !== session || token !== obtenirToken()) return;
        lien = ouvert;
        titre.textContent = "Accès privé aux rapports Stats4U.";
        configurer.hidden = false;
        form.hidden = true;
      } else {
        titre.textContent = "Collecte configurée. Le lien privé des rapports reste à enregistrer une seule fois.";
        afficherConfiguration();
      }
    } catch (problem) {
      if (courant !== session || token !== obtenirToken()) return;
      titre.textContent = problem.message;
      afficherConfiguration();
    }
    actualiser();
  }
  for (const element of liens) element.addEventListener("click", () => {
    if (!obtenirToken() || !lien || !plage) return;
    const adresse = rapportStatistiques(lien, element.dataset.rapport, ...plage);
    window.open(adresse.href, "_blank", "noopener,noreferrer");
  });
  configurer.addEventListener("click", () => { afficherConfiguration(); input.focus(); });
  annuler.addEventListener("click", () => {
    form.reset(); form.hidden = true; configurer.hidden = false; messages.textContent = "";
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const token = obtenirToken(), courant = session;
    if (!token || sauvegarder.disabled) return;
    sauvegarder.disabled = true;
    messages.textContent = "Chiffrement et enregistrement…";
    try {
      const payload = await chiffrerLien(token, input.value);
      if (courant !== session || token !== obtenirToken()) return;
      const precedent = await readStatsAccess(token);
      if (courant !== session || token !== obtenirToken()) return;
      if (precedent?.value.bilan) payload.bilan = precedent.value.bilan;
      await saveStatsAccess(token, payload, precedent);
      if (courant !== session || token !== obtenirToken()) return;
      const ouvert = await ouvrirLien(token, payload);
      if (courant !== session || token !== obtenirToken()) return;
      lien = ouvert;
      form.reset();
      form.hidden = true;
      titre.textContent = "Accès privé aux rapports Stats4U.";
      configurer.hidden = false;
      messages.textContent = "Accès enregistré pour Tyler et Cédric.";
      actualiser();
    } catch (problem) {
      if (courant === session && token === obtenirToken()) messages.textContent = problem.message;
    } finally {
      if (courant === session && token === obtenirToken()) sauvegarder.disabled = false;
    }
  });
  vider();
  return { charger, vider, selectionner(debut, fin) { plage = debut && fin ? [debut, fin] : null; bilan.selectionner(plage); actualiser(); } };
}
