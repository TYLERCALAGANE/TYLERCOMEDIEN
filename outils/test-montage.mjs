import test from "node:test";
import assert from "node:assert/strict";
import { horloge, secondes, reglage, commande, estVideo, MAX_MP4 } from "../site/assets/reglages-montage.mjs";
test("repères, virgule française et durées longues", () => {
  for (const valeur of [0, 0.003, 5.37, 59.999, 300, 3600, 3721.125]) assert.equal(secondes(horloge(valeur)), valeur);
  assert.equal(secondes("01:15,2"), 75.2);
  assert.equal(secondes("75"), 75);
  for (const t of ["", "01:60", "1:79:00", "1x", "-4", "1:"]) assert.ok(Number.isNaN(secondes(t)));
});
test("les vidéos sources sont admissibles indépendamment de leur poids", () => {
  for (const size of [50e6, 75e6, 500e6]) for (const ext of ["MOV", "avi", "mkv", "mp4", "webm", "ogv", "m4v"]) {
    assert.ok(estVideo({ name: "Scène." + ext, size }));
  }
  assert.ok(!estVideo({ name: "scène.mov.pdf" }));
});
test("budget de 25 Mo et définition adaptée à la durée, y compris sans son", () => {
  assert.equal(MAX_MP4, 25e6);
  for (const duree of [1, 16, 30, 60, 120, 300, 600, 900]) {
    const { audio, debit } = reglage(duree);
    assert.ok((audio + debit) * duree * 1000 / 8 <= MAX_MP4 * 0.95);
    assert.equal(reglage(duree, false).audio, 0);
  }
  assert.ok(reglage(30).bord > reglage(300).bord);
  assert.ok(reglage(90, true, .8).debit < reglage(90).debit);
  for (const s of [0, -4, Infinity, NaN, 3600]) assert.throws(() => reglage(s));
});
test("découpe avant compression sans troncature par taille", () => {
  const cmd = commande("source.mov", 42.375, 60.25, reglage(60.25));
  assert.equal(cmd[cmd.indexOf("-ss") + 1], "42.375");
  assert.equal(cmd[cmd.indexOf("-t") + 1], "60.250");
  assert.ok(cmd.includes("libx264") && cmd.includes("aac") && !cmd.includes("-fs"));
  assert.ok(commande("source.mkv", 0, 5, reglage(5, false)).includes("-an"));
});
