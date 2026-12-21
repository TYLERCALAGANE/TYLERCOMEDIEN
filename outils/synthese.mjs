import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';

const secret = process.env.STATS4U_API_KEY?.trim();
if (!secret) { console.log("Synchronisation en attente de configuration."); process.exit(0); }
const key = createHash('sha256').update('TYLER:synthese:v1:' + secret).digest();
const repo = 'https://api.github.com/repos/TYLERCALAGANE/TYLERCOMEDIEN';
const branch = 'rapports-prives';
const path = '/contents/synthese.json';
async function github(route, body, method = 'POST') {
  const res = await fetch(repo + route, {
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'Content-Type': 'application/json' },
    method: body ? method : 'GET', body: body && JSON.stringify(body), redirect: 'error'
  });
  if (!body && res.status === 404) return null;
  if (!res.ok) throw Error('GitHub ' + res.status);
  return res.json();
}
const prior = await github(path + '?ref=' + branch);
let days = {};
if (prior) {
  const blob = Buffer.from(prior.content,'base64');
  const dec = createDecipheriv('aes-256-gcm',key,blob.subarray(0,12));
  dec.setAuthTag(blob.subarray(-16));
  try {
    days = JSON.parse(gunzipSync(Buffer.concat([dec.update(blob.subarray(12,-16)),dec.final()]))).days;
  } catch {
    throw Error("Clé de lecture modifiée. Reconfigurer le chiffrement avant la reprise.");
  }
}
const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
const iso = n => new Date(Date.parse(today) - n*86400000).toISOString().slice(0,10);
async function report(name, date) {
  const url = new URL('https://www.stats4u.net/index.php');
  url.search = new URLSearchParams({action:'insights_api',s4uid:'7338546570',report:name,von:date,bis:date});
  const res = await fetch(url,{headers:{Authorization:'Bearer '+secret},redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!res.ok) throw Error(name+' HTTP '+res.status);
  const data = await res.json();
  if (data.report !== name || String(data.siteid)!=='7338546570' || !Array.isArray(data.rows) ||
      !Array.isArray(data.columns) || data.period?.from!==date || data.period?.to!==date || data.truncated) {
    throw Error('Réponse incomplète ou période incorrecte pour '+name);
  }
  console.log(name, data.columns.filter(c=>/^[a-z_0-9]{1,45}$/i.test(c)).join(', '));
  return {columns:data.columns,rows:data.rows};
}
for (const date of Object.keys(days)) if(date<iso(399)) delete days[date];
let count=0;
for(let i=0;i<400 && iso(i)>='2026-12-21' && count<8;i++){
  const date=iso(i);
  if(i>1 && days[date]) continue;
  const daily={};
  for(const name of ['summary','events','trend']) daily[name]=await report(name,date);
  days[date]=daily;
  count++;
}
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm',key,iv);
const json = JSON.stringify({updated:new Date().toISOString(),days});
const blob = Buffer.concat([iv,cipher.update(gzipSync(json)),cipher.final(),cipher.getAuthTag()]);
if (!prior && !await github('/git/ref/heads/'+branch)) {
  await github('/git/refs',{ref:'refs/heads/'+branch,sha:process.env.GITHUB_SHA});
}
await github(path,{branch,message:'Actualiser la synthèse chiffrée',sha:prior?.sha,content:blob.toString('base64')},'PUT');
