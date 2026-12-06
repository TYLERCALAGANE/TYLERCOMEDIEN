import { chiffrerAcces, codeAleatoire, ouvrirAcces } from "./contribution-acces.mjs";
import { readAccess, saveAccess } from "./contribution-github.mjs?v=2";

const form = document.querySelector("#configurer");
const status = document.querySelector("#activation-statut");
const result = document.querySelector("#code-resultat");
const codeElement = document.querySelector("#code-nouveau");
const submit = form.querySelector("button");
let pending;

form.addEventListener("submit", async event => {
  event.preventDefault();
  const token = form.elements.jeton.value.trim();
  const existingCode = form.elements.codeActuel.value.trim();
  if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(token)) {
    status.textContent = "Utilise un jeton GitHub à permissions fines, qui commence par github_pat_.";
    return;
  }
  if (pending?.token !== token || pending.existingCode !== existingCode) {
    pending = { code: existingCode || codeAleatoire(), token, existingCode };
  }
  submit.disabled = true;
  status.textContent = "Chiffrement et activation de l’accès…";
  try {
    const previous = await readAccess(token);
    if (existingCode) {
      if (!previous) throw new Error("Aucun code actuel à conserver.");
      await ouvrirAcces(previous.value, existingCode);
    }
    await saveAccess(token, await chiffrerAcces(token, pending.code), previous);
    codeElement.textContent = pending.code;
    pending = undefined;
    form.reset();
    form.hidden = true;
    result.hidden = false;
    status.textContent = existingCode
      ? "Jeton renouvelé. Le code d’accès reste le même."
      : "L’espace Tyler est activé.";
  } catch (problem) {
    status.textContent = problem.message || "L’activation a échoué. Réessaie.";
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#copier-code").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeElement.textContent);
    status.textContent = "Code copié.";
  } catch {
    status.textContent = "Sélectionne le code affiché pour le copier.";
  }
});
