import assert from 'node:assert/strict';
import { resumer, dechiffrerRapport } from '../site/assets/synthese.mjs';
import { createHash } from 'node:crypto';
const jour = {summary:{columns:['daily_visitors','pageviews'],rows:[[3,5]]},trend:{columns:[],rows:[]},
 events:{columns:['event','count'],rows:[['rubrique-presse',2],['rubrique-presse-15s',1],['video-lecture',3]]}};
const days={'2026-12-21':jour,'2026-12-22':jour};
const r=resumer(days,'2026-12-21','2026-12-22');
assert.equal(r.audience,6);
assert.equal(r.pages,10);
assert.equal(r.rubriques[0].n,4);
assert.equal(r.rubriques[0].seuils[0],2);
assert.equal(resumer(days,'2026-12-21','2026-12-21').actions.get('video-lecture'),3);
assert.equal(resumer(days,'2026-12-20','2026-12-20'),null);
process.env.STATS4U_API_KEY='exemple-fictif';
let archive;
globalThis.fetch=async (url,options)=>{
  if(String(url).startsWith('https://api.github.com/')){
    if(options.method==='GET') return new Response('',{status:404});
    if(options.method==='PUT') archive=Buffer.from(JSON.parse(options.body).content,'base64');
    return Response.json({});
  }
  const report=url.searchParams.get('report');
  return Response.json({siteid:7338546570,report,period:{from:url.searchParams.get('von'),to:url.searchParams.get('bis')},...jour[report]});
};
await import('./synthese.mjs');
const cle=createHash('sha256').update('TYLER:synthese:v1:exemple-fictif').digest();
const archiveLue=await dechiffrerRapport(archive,cle);
assert.deepEqual(Object.values(archiveLue.days)[0],jour);
await assert.rejects(dechiffrerRapport(archive,new Uint8Array(32)));
console.log('Tests de synthèse et de chiffrement réussis.');
import {lireAudience} from '../site/assets/import-audience.mjs';
const entete='\uFEFFdate,hits,unique,bots\r\n';
const csv=lireAudience(entete+'2026-12-21,10,6,2\r\n2026-12-22,5,4,0');
const bilan=resumer(csv.days,'2026-12-21','2026-12-22');
assert.equal(bilan.audience,10);
assert.equal(bilan.pages,15);
assert.equal(resumer(csv.days,'2026-12-22','2026-12-22').pages,5);
assert.throws(()=>lireAudience(entete+'2026-12-21,10,6,2\n2026-12-21,10,6,2'));
assert.throws(()=>lireAudience(entete+'2026-02-31,10,6,2'));
assert.throws(()=>lireAudience(entete+'2026-12-21,10,,2'));
console.log('Import CSV et périodes vérifiés.');
