// Private scheduled worker only. No HTTP handler. Provider records are never logged or persisted.
const forms={'262977568063068':'consultation_request','262891329339064':'energy_quote_submit','262890751156059':'energy_intake_submit'};
const booking='consultation_booked', service='5012580000000035045';
export function parse(kind,x){
 if(!x||typeof x!=='object')return;
 let id,ref;
 if(kind===booking){
  if(String(x.service_id)!==service||x.booking_type!=='appointment'||x.status?.toUpperCase()!=='UPCOMING')return;
  ref=x.customer_more_info?.cgRef;id=x.booking_id;
 }else{
  if(!Object.hasOwn(forms,x.form_id)||forms[x.form_id]!==kind||x.status!=='ACTIVE')return;
  const fields=Object.values(x.answers||{}).filter(f=>f?.name==='cgref');
  if(fields.length!==1)return;
  ref=fields[0].answer;id=x.id;
 }
 if(typeof id!=='string'||!id.length||typeof ref!=='string'||!/^[0-9a-f]{32}$/.test(ref))return;
 return {kind,ref,id};
}
export async function apply(db,kind,x){
 const m=parse(kind,x);if(!m)return false;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(kind+'|'+m.id));
 const receipt=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
 return !!(await db.prepare('UPDATE OR IGNORE refs SET receipt=? WHERE ref=? AND kind=? AND expires>? AND receipt IS NULL AND claimed=0 RETURNING ref').bind(receipt,m.ref,kind,Date.now()).first());
}
export async function read(env,kind){
 if(kind===booking){
  if(!env.ZOHO_TOKEN||env.ALLOW_ZOHO!=='verified')return [];
  const data={service_id:service,need_customer_more_info:'true',status:'UPCOMING',per_page:60};
  const r=await fetch('https://www.zohoapis.com/bookings/v1/json/fetchappointment',{method:'POST',redirect:'error',headers:{Authorization:'Zoho-oauthtoken '+env.ZOHO_TOKEN},body:new URLSearchParams({data:JSON.stringify(data)})});
  if(!r.ok)return [];
  const v=(await r.json()).response;
  return v?.status==='success'&&Array.isArray(v.returnvalue?.response)?v.returnvalue.response:[];
 }
 const form=Object.keys(forms).find(id=>forms[id]===kind);
 if(!form||!env.JOTFORM_READ_KEY)return [];
 const r=await fetch('https://api.jotform.com/form/'+form+'/submissions?limit=25&orderby=created_at&direction=DESC',{redirect:'error',headers:{APIKEY:env.JOTFORM_READ_KEY}});
 if(!r.ok)return [];
 const v=await r.json();return v.responseCode===200&&Array.isArray(v.content)?v.content:[];
}
export default {async scheduled(_,env){
 if(!env.DB||env.MODE!=='isolated-preview')return;
 await env.DB.prepare('DELETE FROM refs WHERE expires<?').bind(Date.now()-86400000).run();
 for(const kind of [...Object.values(forms),booking]){
  if(!await env.DB.prepare('SELECT 1 FROM refs WHERE kind=? AND expires>? AND claimed=0 AND receipt IS NULL LIMIT 1').bind(kind,Date.now()).first())continue;
  try{for(const x of await read(env,kind))await apply(env.DB,kind,x)}catch{console.warn('Provider verification unavailable',kind)}
 }
}};
