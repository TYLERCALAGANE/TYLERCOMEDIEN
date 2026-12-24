// Test isolé en navigateur du dialogue utilisé dans une fiche, sans connexion au dépôt.
import { installerMontage } from "./montage.mjs";
const id = nom => document.getElementById("montage-" + nom);
const signal = objet => fetch("/controle", { method: "POST", body: JSON.stringify(objet) });
let montage;
function attendre(condition, delai = 60000) {
  const limite = performance.now() + delai;
  return new Promise((ok, echec) => {
    function verifier() {
      if (id("etat").hasAttribute("data-erreur")) return echec(new Error(id("etat").textContent));
      if (condition()) return ok();
      if (performance.now() > limite) return echec(new Error("Délai dépassé. " + id("etat").textContent));
      setTimeout(verifier, 100);
    }
    verifier();
  });
}
try {
  const blob = await (await fetch("/original.avi")).blob();
  const fichier = new File([blob], "original.avi", { type: "video/x-msvideo" });
  let joint;
  montage = installerMontage(mp4 => { joint = mp4; });
  montage.ouvrir(fichier, true);
  await attendre(() => !id("reglages").hidden);
  id("debut").value = "0:02";
  id("debut").dispatchEvent(new Event("input"));
  id("fin").value = "0:01";
  id("fin").dispatchEvent(new Event("input"));
  if (!id("lancer").disabled) throw new Error("Les repères inversés doivent bloquer la conversion.");
  id("tout").click();
  id("lancer").click();
  await attendre(() => !id("resultat").hidden);
  const video = id("resultat").querySelector("video");
  await attendre(() => video.readyState >= 1);
  const duree = video.duration;
  id("joindre").click();
  if (!joint || joint.type !== "video/mp4") throw new Error("La fiche n’a pas reçu le MP4.");
  await signal({ original: fichier.size, taille: joint.size, duree, nom: joint.name });
  // Attendre la fermeture effective du premier dialogue avant sa réouverture.
  await new Promise(resolve => setTimeout(resolve, 150));
  const long = new File([await (await fetch("/long.avi")).blob()], "long.avi", { type: "video/x-msvideo" });
  joint = null;
  montage.ouvrir(long, true);
  await attendre(() => !id("reglages").hidden);
  id("debut").value = "0:30";
  id("debut").dispatchEvent(new Event("input"));
  id("fin").value = "0:36,792";
  id("fin").dispatchEvent(new Event("input"));
  id("lancer").click();
  await attendre(() => !id("resultat").hidden);
  await attendre(() => video.readyState >= 1);
  const dimensions = { largeur: video.videoWidth, hauteur: video.videoHeight, duree: video.duration };
  id("joindre").click();
  await signal({ original: long.size, taille: joint.size, ...dimensions });
} catch (e) {
  await signal({ erreur: e.message });
}
