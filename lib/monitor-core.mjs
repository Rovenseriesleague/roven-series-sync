import {readFileSync} from 'node:fs';
export const config=JSON.parse(readFileSync(new URL('./roven-fixtures.json',import.meta.url),'utf8'));
export const clubs=config.clubs;
const compact=s=>String(s??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export function clubId(name) {
 const n=compact(name);
 const found=clubs.filter(c=>[c.name,...c.aliases].some(a=>compact(a)===n));
 return found.length===1?found[0].id:null;
}
const dateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:config.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
export function matchdayDate(seconds) {
 const p=Object.fromEntries(dateFormat.formatToParts(new Date(seconds*1000)).map(x=>[x.type,x.value]));
 const d=new Date(Date.UTC(+p.year,+p.month-1,+p.day));
 if(+p.hour<config.dateCutoffHour)d.setUTCDate(d.getUTCDate()-1);
 return d.toISOString().slice(0,10);
}
const int=x=>/^\d+$/.test(String(x).trim())?+x:null;
const pct=x=>/^\d+%$/.test(String(x).trim())?parseInt(x,10):null;
export function parseRow(club, row){
 const key=/^friendlyMatch:(\d{10})$/.exec(row.dataMatch||'');
 if(!key)return null;
 const lines=row.text.split('\n').map(s=>s.trim()).filter(Boolean);
 const opponent=clubId(lines[0]);
 if(!opponent||opponent===club)return null;
 const score=lines.find(s=>/^\d+\s*[–—-]\s*\d+$/.test(s));
 if(!score)return null;
 const [a,b]=score.split(/[–—-]/).map(Number);
 const timestamp=+key[1],date=matchdayDate(timestamp);
 const pair=[club,opponent].sort().join(':');
 const fixtures=config.fixtures.filter(f=>[f.homeId,f.awayId].sort().join(':')===pair&&f.date===date);
 if(!fixtures.length)return null;
 const sourceKey=pair+':'+timestamp;
 return {sourceKey,eaMatchId:config.knownSourceIds[sourceKey]||null,timestamp,date,clubId:club,opponentId:opponent,sourceScores:{[club]:a,[opponent]:b},dataMatch:row.dataMatch,fixtureIds:fixtures.map(f=>f.fixtureId)};
}
export function player(row,match) {
 const side=String(row.side??'').split(':')[0],id=side==='ours'?match.clubId:side==='opp'?match.opponentId:null;
 if(!id||row.cells.length!==13)return null;
 const [name,position]=row.cells[0].split('\n').map(s=>s.trim());
 if(!name)return null;
 const rating=/^\d+(\.\d+)?$/.test(row.cells[1])?+row.cells[1]:null;
 return {clubId:id,name,position:position||null,rating:rating>0&&rating<=10?rating:null,goals:int(row.cells[2]),assists:int(row.cells[3]),shots:int(row.cells[4]),shotSuccess:pct(row.cells[5]),passes:int(row.cells[6]),passSuccess:pct(row.cells[7]),tackles:int(row.cells[8]),tackleSuccess:pct(row.cells[9]),saves:int(row.cells[10]),redCards:int(row.cells[11]),minutes:int(row.cells[12]),motm:row.motm===true};
}
export function fixtureReport(items) {
 const byKey=new Map(),conflicts=new Set();
 for(const m of items){
   let old=byKey.get(m.sourceKey);
   if(!old){byKey.set(m.sourceKey,m);continue}
   if(Object.keys(m.sourceScores).some(k=>old.sourceScores[k]!==m.sourceScores[k])){conflicts.add(m.sourceKey);continue}
   const a=new Map(old.players.map(p=>[p.clubId+'|'+p.name,p]));
   for(const p of m.players){const id=p.clubId+'|'+p.name,prev=a.get(id);if(prev&&prev.rating!==null&&p.rating!==null&&prev.rating!==p.rating)conflicts.add(m.sourceKey);if(!prev||prev.rating===null)a.set(id,p)}
   byKey.set(m.sourceKey,{...old,players:[...a.values()]});
 }
 const matches=[...byKey.values()];
 const fixtures=config.fixtures.map(f=>{
   const candidates=matches.filter(m=>m.fixtureIds.includes(f.fixtureId));
   const good=candidates.filter(m=>!conflicts.has(m.sourceKey)&&m.players.some(p=>p.rating!==null&&p.minutes!==null&&p.minutes>=20));
   const exact=good.filter(m=>m.sourceScores[f.homeId]===f.homeScore&&m.sourceScores[f.awayId]===f.awayScore);
   const override=good.filter(m=>m.sourceKey===f.confirmedSourceKey);
   const pick=override.length===1?override[0]:exact.length===1?exact[0]:null;
   return {fixtureId:f.fixtureId,date:f.date,group:f.group,homeId:f.homeId,awayId:f.awayId,officialScore:f.homeScore===null?null:{home:f.homeScore,away:f.awayScore},sourceCandidates:candidates.map(m=>({sourceKey:m.sourceKey,rawScore:{home:m.sourceScores[f.homeId],away:m.sourceScores[f.awayId]},players:m.players.length})),suggestedSourceKey:pick?.sourceKey??null,review:override.length===1?'confirmed_draw_exit_pending_review':pick?'score_match_pending_review':!candidates.length?'not_seen':f.homeScore===null?'awaiting_official_score':'ambiguous_or_score_conflict'};
 });
 return {matches,fixtures,conflictKeys:[...conflicts],summary:{uniqueMatches:matches.length,playerRecords:matches.reduce((n,m)=>n+m.players.length,0),suggestedFixtures:fixtures.filter(f=>f.suggestedSourceKey).length,unmatchedFixtures:fixtures.filter(f=>!f.suggestedSourceKey).length,writesToHub:0,approved:0}};
}
