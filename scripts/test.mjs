import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {read,apply} from './verify.mjs';
import {onRequest} from '../functions/api/conversion.js';
import {readFileSync} from 'node:fs';
const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('references.sql',import.meta.url),'utf8'));
const DB={prepare(q){let stmt=sql.prepare(q);return {all:()=>({success:true,results:stmt.all()}),bind:(...a)=>({run:()=>stmt.run(...a),all:()=>({success:true,results:stmt.all(...a)}),first:()=>stmt.get(...a)})}}};
const origin='https://cg-verify.claritygrid-accounting.pages.dev',env={CG_CONVERSION_DB:DB};
const post=async(data,site=origin)=>{const body=JSON.stringify(data);return (await onRequest({env,request:new Request(origin+'/api/conversion',{method:'POST',body,headers:{Origin:site,'Content-Type':'application/json','Content-Length':String(body.length)}})})).status};
for(const [site,status] of [[origin,204],['https://www.claritygridaccounting.com',404],['https://other.claritygrid-accounting.pages.dev',404]]){
 assert.equal((await onRequest({request:new Request(site+'/api/conversion'),env})).status,status);
}
for(const [form_id,kind] of Object.entries({'262977568063068':'consultation_request','262891329339064':'energy_quote_submit','262890751156059':'energy_intake_submit',zoho:'consultation_booked'})){
 const uuid=()=>crypto.randomUUID().replaceAll('-',''),ref=uuid(),proof=uuid(),a={ref,proof,kind,consent:true,op:'start'},c={...a,op:'claim'};
 const x=form_id==='zoho'?{service_id:'5012580000000035045',status:'upcoming',booking_type:'appointment',booking_id:'test',customer_more_info:{cgRef:ref}}:{form_id,id:'test',status:'ACTIVE',answers:{15:{name:'cgref',answer:ref}}};
 assert.equal(await post(a,'https://other.example'),403);assert.equal(await post({...a,consent:false}),403);
 assert.equal(await post({...a,email:'test@example.invalid'}),400);
 assert.equal(await post(a),204);assert.equal(await post(c),204);assert.deepEqual(await read(env,kind),[]);
 for(const status of ['PENDING','CANCEL','DELETED','PAYMENT_FAILURE'])assert.equal(await apply(DB,kind,{...x,status}),false);
 assert.equal(await apply(DB,kind,{...x,form_id:'wrong',service_id:'wrong'}),false);
 assert.equal(await apply(DB,kind,x),true);assert.equal(await apply(DB,kind,x),false);
 assert.equal(await post({...c,proof:uuid()}),204);assert.equal(await post({...c,consent:false}),403);
 assert.deepEqual((await Promise.all([post(c),post(c)])).sort(),[200,204]);
 const y={...a,ref:uuid()};await post(y);await post({...y,op:'cancel'});assert.equal(await post({...y,op:'claim'}),204);
 const d={...a,ref:uuid()};await post(d);sql.prepare("UPDATE refs SET expires=0,receipt='x'||ref WHERE ref=?").run(d.ref);
 assert.equal(await post({...d,op:'claim'}),204);
 const replay={...x,customer_more_info:{cgRef:y.ref},answers:{15:{name:'cgref',answer:y.ref}},id:'new',booking_id:'new'};
 await post(y);
 assert.equal(await apply(DB,kind,replay),false);
 const pending={...a,ref:uuid()};await post(pending);
 assert.equal(await apply(DB,kind,{...x,customer_more_info:{cgRef:pending.ref},answers:{15:{name:'cgref',answer:pending.ref}}}),false);
 assert.equal(await post({...pending,op:'claim'}),204);
 console.log(kind,'PASS');
}
