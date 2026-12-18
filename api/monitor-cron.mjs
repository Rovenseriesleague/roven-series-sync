import {clubs} from '../lib/monitor-core.mjs';
import {checkRobots,openBrowser,scanClub} from '../lib/monitor-browser.mjs';
import {saveClub,storageConfigured,loadPause,pause} from '../lib/monitor-storage.mjs';
import {json} from '../lib/monitor-auth.mjs';
import {timingSafeEqual} from 'node:crypto';
export default {async fetch(r){
 const s=process.env.CRON_SECRET||'',a=Buffer.from(r.headers.get('authorization')||''),b=Buffer.from('Bearer '+s);
 if(s.length<32||a.length!==b.length||!timingSafeEqual(a,b))return json({error:'Unauthorized'},401);
 if(r.method!=='GET'||process.env.ROVEN_MONITOR_ALLOWED!=='true'||!storageConfigured())return json({error:'Disabled until public-source permission, live tests and private storage are confirmed.'},503);
 const finished=[];let browser;const deadline=Date.now()+260000;
 try{if((await loadPause())?.paused)return json({error:"Monitoring paused; admin review required."},503);await checkRobots();browser=await openBrowser();for(const c of clubs){if(Date.now()>deadline-25000)throw new Error('Time budget reached; incomplete cycle.');const result=await scanClub(browser,c.id,{deadline});if(result.warnings.length)throw new Error('Partial coverage; stop');await saveClub(result);finished.push(c.id);await new Promise(r=>setTimeout(r,1200))}return json({ok:true,finished,writesToHub:0})}
 catch(e){try{await pause(String(e.message).slice(0,300))}catch{}return json({ok:false,finished,error:String(e.message).slice(0,300),action:'Stopped; do not retry automatically; inspect source.'},424)}
 finally{if(browser)await browser.close()}
}};
