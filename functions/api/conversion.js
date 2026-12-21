// Preview only. No public callback accepts or confirms a provider event.
const kinds=['consultation_request','energy_quote_submit','energy_intake_submit','consultation_booked'];
const valid=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s);
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const reply=(status=204)=>new Response(null,{status,headers:{...(status===200?{'X-CG-Receipt':'verified'}:{}),'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
export async function onRequest({request:r,env}){
 const u=new URL(r.url);
 if(!env.CG_CONVERSION_DB||u.origin!=='https://cg-verify.claritygrid-accounting.pages.dev'||u.protocol!=='https:'||u.search||u.hostname==='www.claritygridaccounting.com'||u.hostname==='claritygridaccounting.com')return reply(404);
 if(r.method==='GET'){
  try{
   const ok=await env.CG_CONVERSION_DB.prepare('SELECT ref,proof,kind,expires,receipt,claimed FROM refs LIMIT 0').all();
   return reply(ok.success?204:503);
  }catch{return reply(503)}
 }
 if(r.method!=='POST'||r.headers.get('Origin')!==u.origin||r.headers.get('Content-Type')!=='application/json')return reply(403);
 if(!r.headers.get('Content-Length')||Number(r.headers.get('Content-Length'))>320)return reply(413);
 try{
  const data=await r.json();
  if(Object.keys(data).some(k=>!['ref','proof','kind','op','consent'].includes(k)))return reply(400);
  const {ref,proof,kind,op,consent}=data;
  if(!valid(ref)||!valid(proof)||!kinds.includes(kind)||ref===proof)return reply(400);
  const key=await hash(proof),db=env.CG_CONVERSION_DB,now=Date.now();
  if(op==='cancel'){
   await db.prepare('UPDATE refs SET claimed=1 WHERE ref=? AND proof=?').bind(ref,key).run();
   return reply();
  }
  if(consent!==true)return reply(403);
  if(op==='start'){
   await db.prepare('DELETE FROM refs WHERE expires<?').bind(now-86400000).run();
   await db.prepare('INSERT OR IGNORE INTO refs(ref,proof,kind,expires) VALUES(?,?,?,?)').bind(ref,key,kind,now+1800000).run();
   return reply();
  }
  if(op!=='claim')return reply(400);
  const row=await db.prepare('UPDATE refs SET claimed=1 WHERE ref=? AND proof=? AND kind=? AND expires>? AND claimed=0 AND receipt IS NOT NULL RETURNING kind').bind(ref,key,kind,now).first();
  return reply(row?200:204);
 }catch{return reply(400)}
}
