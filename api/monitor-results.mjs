import {clubs,fixtureReport} from '../lib/monitor-core.mjs';
import {loadClub,storageConfigured} from '../lib/monitor-storage.mjs';
import {auth,json} from '../lib/monitor-auth.mjs';
export default {async fetch(r){
 if(!auth(r))return json({error:'Unauthorized'},401);
 if(r.method==='POST'){
  try{const b=await r.json();if(!Array.isArray(b.items)||b.items.length>600)return json({error:'Invalid items'},400);return json({ok:true,...fixtureReport(b.items)})}catch{return json({error:'Invalid report data'},400)}
 }
 if(r.method!=='GET')return json({error:'Method not allowed'},405);
 if(!storageConfigured())return json({error:'Configure private Vercel Blob storage'},503);
 try{const snapshots=(await Promise.all(clubs.map(c=>loadClub(c.id)))).filter(Boolean);return json({ok:true,snapshots:snapshots.map(({matches,...s})=>({...s,matches:matches.length})),...fixtureReport(snapshots.flatMap(s=>s.matches))})}
 catch(e){return json({error:'Storage read failed'},502)}
}};
