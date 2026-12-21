import { lireAudience } from "./import-audience.mjs";
import { encodeBase64, readStatsAccess, saveStatsAccess } from "./contribution-github.mjs?v=3";

const sections = { accueil:"Accueil", "a-propos":"À propos", "a-lecran":"À l’écran", performeur:"Performeur",
  "book-photo":"Book photo", presse:"Presse", contact:"Contact", "livre-d-or":"Livre d’Or", coulisses:"Coulisses" };
const lire = (row, keys) => keys.map(k=>row[k]).find(x=>x!=null && x!=="");
const nombre = x => /^\d+$/.test(String(x)) && Number.isSafeInteger(+x) ? +x : null;
const objets = rapport => rapport.rows.map(row=>Array.isArray(row) ?
  Object.fromEntries(rapport.columns.map((k,i)=>[k,row[i]])) : row);
const visiteurs = ["daily_visitors","visitors","unique_visitors"];
const vues = ["pageviews","page_views","views","hits"];
export function resumer(days,debut,fin) {
  const dates = Object.keys(days).filter(d=>d>=debut && d<=fin).sort();
  if (!dates.length) return null;
  const actions=new Map();
  let audience=0, pages=0, complet=true;
  for (const date of dates) {
    const jour=days[date];
    const lignes=[...objets(jour.summary),...objets(jour.trend)];
    const valeur=cles=>nombre(lignes.map(row=>lire(row,cles) ?? (cles.includes(row.metric)?row.value:null)).find(v=>v!=null));
    const a=valeur(visiteurs), v=valeur(vues);
    audience=audience===null || a===null ? null : audience+a;
    pages=pages===null || v===null ? null : pages+v;
    for(const row of objets(jour.events)){
      const nom=lire(row,["event","event_name","name","label"]);
      const n=nombre(lire(row,["count","events","total","event_count","hits","occurrences","triggers"]));
      if(!nom || n===null){complet=false;continue;}
      actions.set(nom,(actions.get(nom)||0)+n);
    }
  }
  const rubriques=Object.entries(sections).map(([id,titre])=>{
    const prefixe="rubrique-"+id;
    return {titre,n:actions.get(prefixe)||0,seuils:[15,60,180].map(s=>actions.get(prefixe+"-"+s+"s")||0)};
  }).filter(r=>r.n||r.seuils.some(Boolean)).sort((a,b)=>b.n-a.n);
  return {dates,audience,pages,actions,rubriques,complet};
}
const format = n=> n===null ? "Indisponible" : n.toLocaleString("fr-FR");
function ajouter(parent,tag,texte){
  const el=document.createElement(tag);
  el.textContent=texte;
  parent.append(el);
  return el;
}
export async function dechiffrerRapport(bytes,cle){
  const key=await crypto.subtle.importKey("raw",cle,"AES-GCM",false,["decrypt"]);
  const zip=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12)},key,bytes.slice(12));
  return new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const enc=new TextEncoder();
async function cleLocale(token){
  const raw=await crypto.subtle.digest("SHA-256",enc.encode("TYLER:lecture-synthese:v1:"+token));
  return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
}
export function installerSynthese(root,token){
  const zone=root.querySelector("#bilan"), etat=root.querySelector("#bilan-etat");
  const form=root.querySelector("#bilan-cle"), details=form.closest("details");
  let source, plage, session=0;
  const fichier=root.querySelector("#bilan-csv"), effacer=root.querySelector("#bilan-effacer");
  const info=root.querySelector("#bilan-import");
  function retirerImport(){
    fichier.value=""; info.textContent=""; effacer.hidden=true;
    if(source?.importLocal)source=null;
  }
  fichier.addEventListener("change",async()=>{
    const csv=fichier.files[0];
    if(!csv || !token()) return;
    const id=++session;
    try{
      if(csv.size>512000) throw Error("Fichier trop volumineux pour un export quotidien.");
      const resultat=lireAudience(await csv.text());
      if(id!==session)return;
      const dates=Object.keys(resultat.days).sort();
      const court=d=>d.split("-").reverse().join("/");
      source=resultat;
      effacer.hidden=false;
      etat.textContent="Import local du "+court(dates[0])+" au "+court(dates.at(-1))+". Sélectionne une période couverte par le fichier.";
      info.textContent="Ce fichier sera oublié à la déconnexion.";
      afficher();
    }catch(e){
      if(id===session)info.textContent=e.message;
    }finally{if(id===session)fichier.value="";}
  });
  effacer.onclick=()=>{retirerImport();zone.replaceChildren();void charger();};
  function afficher(){
    zone.replaceChildren();
    if (!source || !plage) return;
    const [debut,fin]=plage;
    const r=resumer(source.days,debut,fin);
    if (!r){ajouter(zone,"p","Aucune donnée disponible pour cette période.");return;}
    const nb=1+(Date.parse(fin)-Date.parse(debut))/86400000;
    const n=nom=>r.complet ? r.actions.get(nom)||0 : null;
    const cartes=ajouter(zone,"div","");
    cartes.className="bilan-cartes";
    function chiffre(titre,val){
      const bloc=ajouter(cartes,"div","");
      ajouter(bloc,"strong",format(val));ajouter(bloc,"span",titre);
    }
    chiffre(nb===1?"Visiteurs estimés":"Visiteurs cumulés par jour",r.audience);
    chiffre("Pages vues",r.pages);
    if(source.importLocal){
      chiffre("Vues de robots",r.dates.reduce((s,d)=>s+source.days[d].summary.rows[0][2],0));
      if(r.dates.length<nb)ajouter(zone,"p","Période partielle · "+r.dates.length+" jour(s) disponible(s) sur "+nb+".");
      if(nb>1)ajouter(zone,"p","Une personne qui revient un autre jour est comptée à nouveau.");
      ajouter(zone,"p","Le CSV ne contient pas les interactions avec les médias. Elles restent consultables dans les rapports détaillés.");
      return;
    }
    chiffre("Lectures vidéo",n("video-lecture"));
    chiffre("Diaporamas ouverts",n("diaporama-ouverture"));
    if(r.dates.length<nb) ajouter(zone,"p","Période partielle · "+r.dates.length+" jour(s) disponible(s) sur "+nb+".");
    if(nb>1) ajouter(zone,"p","Une même personne peut être comptée à nouveau un autre jour.");
    if(!r.complet){ajouter(zone,"p","Le format des interactions n’est pas reconnu. Consulte le rapport détaillé.");return;}
    if(r.rubriques.length){
      ajouter(zone,"h3","Rubriques consultées");
      const table=ajouter(zone,"table","");
      const entete=ajouter(table,"tr","");
      for(const nom of ["Rubrique","Ouvertures","≥ 15 s","≥ 1 min","≥ 3 min"]) ajouter(entete,"th",nom);
      for(const item of r.rubriques){
        const tr=ajouter(table,"tr","");
        ajouter(tr,"th",item.titre);
        for(const v of [item.n,...item.seuils]) ajouter(tr,"td",format(v));
      }
      ajouter(zone,"p","Chaque durée indique combien de consultations ont atteint le seuil indiqué, onglet visible. Les colonnes ne s’additionnent pas.");
    }
    const medias=ajouter(zone,"div","");
    medias.className="statistiques-cartes";
    function groupe(titre,mesures){
      const bloc=ajouter(medias,"section","");
      bloc.className="statistiques-carte";
      ajouter(bloc,"h3",titre);
      for(const [nom,id] of mesures){
        const ligne=ajouter(bloc,"div",nom);
        ajouter(ligne,"b",format(n(id)));
      }
    }
    groupe("Vidéos",[["Au moins 10 s","video-lecture-10s"],["Au moins 30 s","video-lecture-30s"],["Au moins 1 min","video-lecture-60s"],["Au moins 3 min","video-lecture-180s"],["Fin atteinte","video-fin"]]);
    groupe("Photos",[["Changements manuels","photo-navigation-manuelle"],["Diaporama ≥ 15 s","diaporama-15s"],["Diaporama ≥ 1 min","diaporama-60s"],["Diaporama ≥ 3 min","diaporama-180s"]]);
    groupe("Presse",[["Articles agrandis","presse-scan-ouverture"],["PDF ouverts à part","presse-pdf-ouverture"],["Zooms sur les articles","presse-scan-zoom"],["Zooms sur les PDF","presse-pdf-zoom"],["Liens externes","presse-lien-externe"]]);
  }
  async function charger(secret){
    retirerImport();zone.replaceChildren();source=null;
    const id=++session, t=token();
    if(!t)return;
    etat.textContent="Lecture de la synthèse…";
    try{
      const config=await readStatsAccess(t);
      if(id!==session)return;
      if(!secret && !config?.value?.bilan){
        etat.textContent="La synchronisation des chiffres est en attente d’activation. Les rapports Stats4U restent accessibles ci-dessous.";return;
      }
      const local=await cleLocale(t);
      const cle=secret ? await crypto.subtle.digest("SHA-256",enc.encode("TYLER:synthese:v1:"+secret)) :
        await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(config.value.bilan.iv)},local,decode(config.value.bilan.data));
      const response=await fetch("https://api.github.com/repos/TYLERCALAGANE/TYLERCOMEDIEN/contents/synthese.json?ref=rapports-prives",{
        headers:{Accept:"application/vnd.github.raw+json",Authorization:"Bearer "+t},cache:"no-store",redirect:"error"});
      if(!response.ok)throw Error();
      const resultat=await dechiffrerRapport(new Uint8Array(await response.arrayBuffer()),cle);
      if(id!==session)return;
      if(secret){
        const iv=crypto.getRandomValues(new Uint8Array(12));
        const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},local,cle);
        if(id!==session)return;
        await saveStatsAccess(t,{...config.value,bilan:{iv:encodeBase64(iv),data:encodeBase64(new Uint8Array(data))}},config);
        if(id!==session)return;
        details.open=false;
      }
      source=resultat;
      etat.textContent="Dernière synchronisation le "+new Date(source.updated).toLocaleString("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"})+" (Paris).";
      afficher();
    }catch{
      if(id===session)etat.textContent="Synthèse indisponible. Vérifie la dernière synchronisation et la clé de lecture.";
    }
  }
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const valeur=form.elements.secret.value.trim();form.reset();
    if(valeur)void charger(valeur);
  });
  root.querySelector("#bilan-actualiser").onclick=()=>charger();
  return {charger,selectionner(p){plage=p;afficher();},vider(){session++;retirerImport();source=plage=null;zone.replaceChildren();etat.textContent="";form.reset();details.open=false;}};
}
