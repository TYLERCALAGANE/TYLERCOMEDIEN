import assert from "node:assert/strict";
import { test } from "node:test";
import { installerVignette } from "../site/assets/vignette-video.mjs";
import { publishEntry } from "../site/assets/contribution-github.mjs";

// Vérifie le contrat DOM de l’éditeur sans décoder de vidéo dans Node.
class Element extends EventTarget {
  value = "";
  hidden = false;
  disabled = false;
  checkValidity() { return this.value === "" || Number(this.value) >= 0; }
  removeAttribute(name) { delete this[name]; }
}
function editeur() {
  const video = new Element();
  Object.assign(video, { readyState: 2, duration: 180, videoWidth: 1920, videoHeight: 1080 });
  let time = 0;
  Object.defineProperty(video, "currentTime", {
    get: () => time,
    set: value => { time = value; queueMicrotask(() => video.dispatchEvent(new Event("seeked"))); },
  });
  video.pause = video.load = () => {};
  const minutes = new Element(), secondes = new Element(), choisir = new Element();
  secondes.checkValidity = () => secondes.value === "" || (Number(secondes.value) >= 0 && Number(secondes.value) < 60);
  const image = new Element(), statut = new Element(), champ = new Element();
  const nodes = { video, '[name="vignette_minutes"]': minutes, '[name="vignette_secondes"]': secondes,
    button: choisir, img: image, '[role="status"]': statut };
  champ.querySelector = query => nodes[query];
  globalThis.location = { href: "https://tylercalagane.github.io/TYLERCOMEDIEN/contribuer/" };
  globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {} }),
    toBlob: callback => callback(new Blob(["image"], { type: "image/jpeg" })) }) };
  return { editor: installerVignette(champ), champ, video, minutes, secondes, choisir, image, statut };
}

test("capture au repère demandé, conservation et remplacement d’une vignette", async () => {
  const { editor, video, minutes, secondes } = editeur();
  editor.charger("blob:video");
  assert.equal(await editor.preparer(), undefined);
  minutes.value = "1";
  secondes.value = "12.5";
  const capture = await editor.preparer();
  assert.equal(capture.secondes, 72.5);
  assert.equal(video.currentTime, 72.5);
  assert.equal(capture.blob.type, "image/jpeg");
  editor.charger("video.mp4", { vignette: "contributions/image.jpg", vignette_secondes: 72.5 });
  assert.equal(minutes.value, 1);
  assert.equal(secondes.value, "12.5");
  assert.equal(await editor.preparer(), undefined);
  secondes.value = "15";
  assert.equal((await editor.preparer()).secondes, 75);
  editor.vider();
});

test("capture à zéro, repères invalides et fermeture pendant une capture", async () => {
  const { editor, champ, image, video, minutes, secondes } = editeur();
  editor.charger("video.mp4");
  minutes.value = "0";
  secondes.value = "0";
  assert.equal((await editor.preparer()).secondes, 0);
  secondes.value = "60";
  await assert.rejects(editor.preparer(), /secondes entre/);
  minutes.value = "3";
  secondes.value = "0";
  await assert.rejects(editor.preparer(), /avant la fin/);
  editor.charger("autre.mp4");
  video.readyState = 0;
  minutes.value = "0";
  secondes.value = "1";
  const attente = editor.preparer();
  editor.vider();
  await attente;
  assert.equal(champ.hidden, true);
  assert.equal(image.hidden, true);
  assert.equal(await editor.preparer(), null);
});

test("publication atomique : remplacer ou supprimer une vignette conserve les autres médias", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const video = `contributions/${id}-22222222-2222-4222-8222-222222222222.mp4`;
  const oldPoster = `contributions/${id}-33333333-3333-4333-8333-333333333333.jpg`;
  const newPoster = `contributions/${id}-44444444-4444-4444-8444-444444444444.jpg`;
  const old = { titre: "Vidéo", medias: [{ type: "video", source: video, vignette: oldPoster }] };
  let tree;
  globalThis.fetch = async (url, options) => {
    const route = new URL(url).pathname;
    const data = options.body ? JSON.parse(options.body) : null;
    let result;
    if (route.endsWith("/git/ref/heads/main")) result = { object: { sha: "latest-contribution" } };
    else if (route.endsWith("/git/commits/latest-contribution")) result = { sha: "latest-contribution", tree: { sha: "latest-tree" } };
    else if (route.includes("/contents/")) result = { sha: "version", content: btoa(JSON.stringify(old)) };
    else if (route.endsWith("/git/trees")) { tree = data; result = { sha: "tree" }; }
    else if (route.endsWith("/git/commits")) { assert.deepEqual(data.parents, ["latest-contribution"]); result = { sha: "commit" }; }
    else if (route.endsWith("/git/blobs")) result = { sha: "poster-blob" };
    else if (route.endsWith("/git/refs/heads/main")) result = {};
    else throw new Error(`Requête inattendue : ${route}`);
    return { ok: true, json: async () => result };
  };
  const fiche = { ...old, medias: [{ ...old.medias[0], vignette: newPoster, vignette_secondes: 12 }] };
  await publishEntry("test", { rubrique: "cinema", id, version: "version", fiche,
    uploads: [{ source: newPoster, bytes: new Uint8Array([255, 216, 255]) }] });
  assert.equal(tree.base_tree, "latest-tree");
  assert(tree.tree.some(entry => entry.path === `contenu/medias/${oldPoster}` && entry.sha === null));
  assert(tree.tree.some(entry => entry.path === `contenu/medias/${newPoster}` && entry.sha === "poster-blob"));
  assert(!tree.tree.some(entry => entry.path === `contenu/medias/${video}`));
  await publishEntry("test", { rubrique: "cinema", id, version: "version", fiche: old });
  assert(!tree.tree.some(entry => entry.sha === null));
  await publishEntry("test", { rubrique: "cinema", id, version: "version" });
  assert(tree.tree.some(entry => entry.path === `contenu/medias/${video}` && entry.sha === null));
  assert(tree.tree.some(entry => entry.path === `contenu/medias/${oldPoster}` && entry.sha === null));
});
