// Format de l’export quotidien Stats4U. Aucun contenu du fichier n’est envoyé.
export function lireAudience(texte) {
  const lignes = texte.replace(/^\uFEFF/, "").trim().split(/\r?\n/).filter(l => l.trim());
  const erreur = () => { throw new Error("Export CSV Stats4U invalide ou incomplet. Vérifie le fichier et les dates."); };
  if (lignes.length < 2 || lignes.length > 401) erreur();
  const separateur = [",", ";", "\t"].find(s => lignes[0].includes(s));
  if (!separateur) erreur();
  const champs = l => l.split(separateur).map(x => x.trim().replace(/^"([^"]*)"$/, "$1"));
  const noms = champs(lignes.shift()).map(x => x.toLowerCase());
  if (!["date","hits","unique","bots"].every(k => noms.filter(n => n===k).length === 1)) erreur();
  const days = {};
  for (const ligne of lignes) {
    const valeurs = champs(ligne);
    if (valeurs.length !== noms.length) erreur();
    const valeur = k => valeurs[noms.indexOf(k)];
    const date = valeur("date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10) !== date || days[date]) erreur();
    const nombres = ["hits","unique","bots"].map(valeur);
    if (!nombres.every(x => /^\d+$/.test(x) && Number.isSafeInteger(Number(x)))) erreur();
    days[date] = {summary:{columns:["hits","daily_visitors","bots"],rows:[nombres.map(Number)]},
      trend:{columns:[],rows:[]},events:{columns:[],rows:[]}};
  }
  return {days, importLocal:true};
}
