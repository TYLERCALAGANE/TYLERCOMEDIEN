import { chiffrerAcces, codeAleatoire } from "./contribution-acces.mjs";
import { saveAccess } from "./contribution-github.mjs";

const form = document.querySelector("#configurer");
const status = document.querySelector("#activation-statut");
const result = document.querySelector("#code-resultat");
const codeElement = document.querySelector("#code-nouveau");
const submit = form.querySelector("button");
let pending;

form.addEventListener("submit", async event => {
  event.preventDefault();
  const token = form.elements.jeton.value.trim();
  if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(token)) {
    status.textContent = "Utilise un jeton GitHub à permissions fines, qui commence par github_pat_.";
    return;
  }
  if (pending?.token !== token) {
    const code = codeAleatoire();
    pending = { code, token };
  }
  submit.disabled = true;
  status.textContent = "Chiffrement et activation de l’accès…";
  try {
    await saveAccess(token, await chiffrerAcces(token, pending.code));
    codeElement.textContent = pending.code;
    pending = undefined;
    form.reset();
    form.hidden = true;
    result.hidden = false;
    status.textContent = "L’espace Tyler est activé.";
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
