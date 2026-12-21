const fuseau = "Europe/Paris";
const millisecondesJour = 86_400_000;
const dateParis = new Intl.DateTimeFormat("fr-FR", {
  timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit",
});
const dateLongue = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });
const moisLong = new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" });
const moisAnnee = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

function dateUTC(annee, mois, jour) {
  const date = new Date(0);
  date.setUTCFullYear(annee, mois - 1, jour);
  return date;
}

function ajouterJours(date, jours) {
  return new Date(date.getTime() + jours * millisecondesJour);
}

function dateISO(date) {
  return date.toISOString().slice(0, 10);
}

function lundi(date) {
  return ajouterJours(date, -((date.getUTCDay() + 6) % 7));
}

function semaineISO(date) {
  const debut = lundi(date);
  const annee = ajouterJours(debut, 3).getUTCFullYear();
  const numero = (debut - lundi(dateUTC(annee, 1, 4))) / (7 * millisecondesJour) + 1;
  return { annee, numero };
}

export function plageStatistiques(periode, annee, numero = 1) {
  switch (periode) {
    case "semaine": {
      const debut = ajouterJours(lundi(dateUTC(annee, 1, 4)), 7 * (numero - 1));
      return [debut, ajouterJours(debut, 6)];
    }
    case "mois": return [dateUTC(annee, numero, 1), dateUTC(annee, numero + 1, 0)];
    case "annee": return [dateUTC(annee, 1, 1), dateUTC(annee, 12, 31)];
  }
}

export function installerStatistiques(tableau, selectionner = () => {}) {
  const modes = [...tableau.querySelectorAll('input[name="periode-statistiques"]')];
  const jour = tableau.querySelector("#statistiques-jour");
  const annee = tableau.querySelector("#statistiques-annee");
  const semaine = tableau.querySelector("#statistiques-semaine");
  const mois = tableau.querySelector("#statistiques-mois");
  const plage = tableau.querySelector("#statistiques-plage");
  const periodeActive = () => modes.find(mode => mode.checked).value;
  let aujourdHui, semaineCourante, selections;

  function afficherPlage() {
    selectionner(null, null);
    const periode = periodeActive();
    if (periode === "jour") {
      plage.textContent = jour.validity.valid ? dateLongue.format(new Date(`${jour.value}T00:00:00Z`)) : "Choisis une date valide.";
      if (jour.validity.valid) selectionner(jour.value, jour.value);
      return;
    }
    if (!annee.validity.valid) {
      plage.textContent = "Choisis une année valide.";
      return;
    }

    const selection = selections[periode];
    const [debut, fin] = plageStatistiques(periode, selection.annee, selection.numero);
    const intervalle = `du ${dateLongue.format(debut)} au ${dateLongue.format(fin)}`;
    const libelle = periode === "semaine" ? `Semaine ${selection.numero}` :
      periode === "mois" ? moisAnnee.format(debut) : `Année ${selection.annee}`;
    plage.textContent = `${libelle} · ${intervalle}${fin > aujourdHui ? " · en cours" : ""}`;
    selectionner(dateISO(debut), dateISO(fin > aujourdHui ? aujourdHui : fin));
  }

  function remplirPeriodes() {
    const periode = periodeActive();
    const selection = selections[periode];
    if (periode === "semaine") {
      const limite = selection.annee === semaineCourante.annee ? semaineCourante.numero :
        semaineISO(dateUTC(selection.annee, 12, 28)).numero;
      semaine.replaceChildren(...Array.from({ length: limite }, (_, index) => {
        const [debut, fin] = plageStatistiques("semaine", selection.annee, index + 1);
        return new Option(`${index + 1} · ${dateLongue.format(debut)} au ${dateLongue.format(fin)}`, index + 1);
      }));
      selection.numero = Math.min(selection.numero, limite);
      semaine.value = String(selection.numero);
    }
    if (periode === "mois") {
      const limite = selection.annee === aujourdHui.getUTCFullYear() ? aujourdHui.getUTCMonth() + 1 : 12;
      mois.replaceChildren(...Array.from({ length: limite }, (_, index) =>
        new Option(moisLong.format(dateUTC(selection.annee, index + 1, 1)), index + 1)));
      selection.numero = Math.min(selection.numero, limite);
      mois.value = String(selection.numero);
    }
  }

  function changerPeriode() {
    const periode = periodeActive();
    jour.closest("label").hidden = periode !== "jour";
    annee.closest("label").hidden = periode === "jour";
    semaine.closest("label").hidden = periode !== "semaine";
    mois.closest("label").hidden = periode !== "mois";
    semaine.disabled = mois.disabled = false;
    if (periode !== "jour") {
      annee.max = String(periode === "semaine" ? semaineCourante.annee : aujourdHui.getUTCFullYear());
      annee.value = String(selections[periode].annee);
      remplirPeriodes();
    }
    afficherPlage();
  }

  for (const mode of modes) mode.addEventListener("change", changerPeriode);
  jour.addEventListener("change", afficherPlage);
  annee.addEventListener("change", () => {
    const valide = annee.validity.valid;
    semaine.disabled = mois.disabled = !valide;
    if (valide) {
      selections[periodeActive()].annee = annee.valueAsNumber;
      remplirPeriodes();
    }
    afficherPlage();
  });
  for (const selecteur of [semaine, mois]) {
    selecteur.addEventListener("change", () => {
      selections[periodeActive()].numero = Number(selecteur.value);
      afficherPlage();
    });
  }

  return (maintenant = new Date()) => {
    const parties = Object.fromEntries(dateParis.formatToParts(maintenant).map(({ type, value }) => [type, value]));
    aujourdHui = dateUTC(Number(parties.year), Number(parties.month), Number(parties.day));
    semaineCourante = semaineISO(aujourdHui);
    selections = {
      semaine: { ...semaineCourante },
      mois: { annee: aujourdHui.getUTCFullYear(), numero: aujourdHui.getUTCMonth() + 1 },
      annee: { annee: aujourdHui.getUTCFullYear() },
    };
    jour.value = jour.max = dateISO(aujourdHui);
    modes[0].checked = true;
    changerPeriode();
  };
}
