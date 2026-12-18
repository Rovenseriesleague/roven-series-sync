import {clubs,clubId,parseRow,player} from './monitor-core.mjs';
const domain='https://www.proclubsanalytics.com';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function checkRobots(){
 const r=await fetch(domain+'/robots.txt',{redirect:'error',signal:AbortSignal.timeout(8000),headers:{'User-Agent':'RovenSeriesMonitor/1.0 (public match monitoring)'}});
 if(!r.ok)throw new Error('Robots check HTTP '+r.status+' — stop; do not retry.');
 const body=await r.text();
 if(!/User-agent:\s*\*/i.test(body)||!/Allow:\s*\//i.test(body)||/^\s*Disallow:\s*\S+/im.test(body))throw new Error('Robots rules changed or unclear — stop; obtain permission.');
}
export async function openBrowser(){
 const [{default:chromium},{default:puppeteer}]=await Promise.all([import('@sparticuz/chromium'),import('puppeteer-core')]);
 return puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,defaultViewport:{width:1280,height:900}});
}
export async function scanClub(browser,id,{deadline=Date.now()+150000}={}){
 if(!clubs.some(c=>c.id===id))throw new Error('Club not registered.');
 const page=await browser.newPage();
 try{
   page.setDefaultTimeout(12000);
   await page.emulateTimezone('Asia/Jakarta');
   await page.setViewport({width:1280,height:900});
   const url=domain+'/club/'+id+'?lang=en&platform=common-gen5&edition=fc27#matches';
   const nav=await page.goto(url,{waitUntil:'domcontentloaded',timeout:25000});
   if(!nav||!nav.ok())throw new Error('Public page HTTP '+(nav?.status()||'unknown')+' — stop; do not retry.');
   await page.waitForSelector('#club-title',{visible:true});
   const title=await page.$eval('#club-title',e=>e.innerText);
   if(clubId(title)!==id)throw new Error('Unexpected club title — stop.');
   const bodyText=await page.$eval('body',e=>e.innerText.slice(0,1000));
   if(/verify you are human|access denied|too many requests|captcha/i.test(bodyText))throw new Error('Access restriction — stop; do not retry.');
   // Use only public UI buttons and rendered stats. No hidden endpoints or direct requests to EA.
   const existing=await page.$('#matches');
   if(!existing){const button=await page.$('#clubbar button:last-child');if(button)await button.click()}
   await page.waitForSelector('#matches button[data-match]',{visible:true,timeout:20000});
   const found=new Map(), warnings=[];let pagesRead=0;
   try{await page.waitForFunction(()=>/Updated\s+(just now|(?:\d+|a|an)\s+(second|minute|hour|day))/i.test(document.querySelector('#club-screen')?.innerText||''),{timeout:15000})}
   catch{warnings.push('Source freshness not confirmed (possibly saved/cached results). No automatic storage.')}
   for(let pageNo=0;pageNo<3;pageNo++){
    if(Date.now()>deadline-15000){warnings.push('Time limit; coverage partial.');break}
    pagesRead++;
    const rows=await page.$$eval('#matches button[data-match]',bs=>bs.map(b=>({dataMatch:b.getAttribute('data-match'),text:b.innerText})));
    for(const row of rows){
      const m=parseRow(id,row);
      if(!m||found.has(m.sourceKey))continue;
      if(Date.now()>deadline-15000){warnings.push('Time limit; coverage partial.');break}
      const selector='#matches button[data-match="'+m.dataMatch+'"]';
      await page.click(selector);
      await page.waitForSelector('#sheet-match[open]',{visible:true});
      const buttons=await page.$$('#match-tabs [role=tab]');
      let target=null;
      for(const b of buttons){if(await b.evaluate(e=>e.innerText.trim())==='Players'){target=b;break}}
      if(!target)throw new Error('Player tab not found; layout changed; stop.');
      await target.click();
      await page.waitForSelector('#mp-list tr button[data-pm]',{visible:true});
      const teams=await page.$$eval('#mp-teams button',bs=>bs.map(b=>({name:b.innerText,side:b.getAttribute('data-team')})));
      if(clubId(teams.find(t=>t.side==='ours')?.name)!==id||clubId(teams.find(t=>t.side==='opp')?.name)!==m.opponentId)throw new Error('Match team mismatch; stop.');
      const raw=await page.$$eval('#mp-list tr',rs=>rs.map(r=>({cells:[...r.cells].map(c=>c.innerText.trim()),side:r.querySelector('button[data-pm]')?.getAttribute('data-pm'),motm:!!r.querySelector('[aria-label="Man of the match"],[title="Man of the match"],img[alt="Man of the match"]')})));
      const players=raw.map(r=>player(r,m)).filter(Boolean);
      if(players.length!==raw.length||!players.some(p=>p.clubId===id)||!players.some(p=>p.clubId===m.opponentId))throw new Error('Incomplete player table; stop without partial match.');
      found.set(m.sourceKey,{...m,players});
      const close=await page.$('#sheet-match button[aria-label="Close"]')||await page.$('#sheet-match button:first-of-type');
      if(!close)throw new Error('Close button not found; layout changed; stop.');
      await close.click();await page.waitForSelector('#sheet-match[open]',{hidden:true});await wait(850);
    }
    // Bounded page traversal only when a visible, enabled Next control exists.
    const nexts=await page.$$('#match-pages button');let next;
    for(const b of nexts){const a=await b.evaluate(e=>({name:(e.getAttribute('aria-label')||e.title||e.innerText).trim(),disabled:e.disabled||e.getAttribute('aria-disabled')==='true'}));if(!a.disabled&&/^(next( page)?|›|»|>)$/i.test(a.name)){next=b;break}}
    if(!next){
      const pages=await page.$eval('#match-pages',e=>e.innerText).catch(()=> '');
      const count=pages.match(/(\d+)\s*[–—-]\s*(\d+)\s+of\s+(\d+)/i);
      if(count&&+count[2]<+count[3])warnings.push('More matches exist, but next-page control was not recognized.');
      break;
    }
    if(pageNo===2){warnings.push('Additional match pages not scanned (limit 3).');break}
    await next.click();await wait(1000);
   }
   return {clubId:id,clubName:title,source:url,scannedAt:new Date().toISOString(),pagesRead,warnings,matches:[...found.values()]};
 }finally{await page.close()}
}
