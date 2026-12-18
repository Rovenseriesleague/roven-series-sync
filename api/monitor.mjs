import {clubs,fixtureReport} from '../lib/monitor-core.mjs';
import {checkRobots,openBrowser,scanClub} from '../lib/monitor-browser.mjs';
import {saveClub,storageConfigured} from '../lib/monitor-storage.mjs';
import {auth,json} from '../lib/monitor-auth.mjs';
export default {async fetch(r){
 if(r.method!=='POST')return json({error:'POST only'},405);
 if(!process.env.ROVEN_PROBE_KEY)return json({error:'Configure ROVEN_PROBE_KEY first'},503);
 if(!auth(r))return json({error:'Unauthorized'},401);
 let b;
 try{b=await r.json()}catch{return json({error:'Invalid JSON'},400)}
 const id=String(b.clubId||'');
 if(!clubs.some(c=>c.id===id))return json({error:'Unknown club'},400);
 let browser;
 try{
  await checkRobots();
  browser=await openBrowser();
  const result=await scanClub(browser,id);
  const stored=b.persist===true&&result.warnings.length===0?await saveClub(result):false;
  return json({ok:true,result,storageConfigured:storageConfigured(),stored,writesToHub:0});
 }catch(e){return json({ok:false,error:String(e.message).slice(0,300),action:'STOP; inspect source and logs. No retry or next club on denial.',writesToHub:0},424)}
 finally{if(browser)await browser.close()}
}};
