export const CLUBS = Object.freeze({"112856":"APEX","653591":"Accordo","48776":"FM CIKI","74731":"APX","51480":"Djambrong","105927":"Elang Timur","51529":"Fortis","502046":"FunHell","438867":"Jagal","9289":"Jakarta Club","7261":"Koempoel","365805":"Kollektivo","120027":"Nocturne"});
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=x=>(typeof x==='string'||Number.isSafeInteger(x))&&/^\d{1,25}$/.test(String(x));
const num=x=>(typeof x==='number'||(typeof x==='string'&&x.trim()!==''))&&Number.isFinite(Number(x))?Number(x):null;
const uint=x=>{const n=num(x);return n!==null&&Number.isSafeInteger(n)&&n>=0?n:null};
const name=x=>typeof x==='string'?x.trim().slice(0,160):'';
export function normalize(input) {
  const source=Array.isArray(input)?input:input?.matches;
  if(!Array.isArray(source)||source.length>500)throw new Error('Gunakan array matches, maksimal 500 record.');
  const byId=new Map(), stats={registeredClubs:Object.keys(CLUBS).length,received:source.length,eligibleUnique:0,duplicateRecords:0,excludedOutside:0,invalid:0,playerRecords:0,shortMatches:0,missingRatings:0};
  for(const m of source){
    const ts=uint(m?.timestamp);
    if(!obj(m)||!id(m.matchId)||!ts||!obj(m.clubs)||!obj(m.players)){stats.invalid++;continue}
    const teams=Object.keys(m.clubs).sort();
    if(teams.length!==2||!teams.every(k=>Object.hasOwn(CLUBS,k))){stats.excludedOutside++;continue}
    const match={matchId:String(m.matchId),timestamp:ts,clubs:{},players:{}};
    let invalid=false;
    for(const k of teams){
      const goals=uint(m.clubs[k]?.goals);
      if(goals===null||!obj(m.players[k])){invalid=true;break}
      match.clubs[k]={goals,details:{name:name(m.clubs[k]?.details?.name)||CLUBS[k]}};
      match.players[k]={};
      for(const [pid,p] of Object.entries(m.players[k])){
        if(!id(pid)||!obj(p)||!name(p.playername||p.name))continue;
        const r=num(p.rating);
        match.players[k][pid]={playername:name(p.playername||p.name),pos:name(p.pos).toLowerCase(),rating:r!==null&&r>0&&r<=10?r:null,goals:uint(p.goals),assists:uint(p.assists),mom:Number(p.mom)===1?1:0,secondsPlayed:uint(p.secondsPlayed??p.gameTime)};
      }
      if(!Object.keys(match.players[k]).length){invalid=true;break}
    }
    if(invalid){stats.invalid++;continue}
    const old=byId.get(match.matchId);
    if(old){
      stats.duplicateRecords++;
      if(old.timestamp!==match.timestamp||Object.keys(old.clubs).join('|')!==teams.join('|')||teams.some(k=>old.clubs[k].goals!==match.clubs[k].goals))throw new Error('Konflik hasil pertandingan: '+match.matchId+'. Periksa data sebelum impor.');
      for(const k of teams){
        for(const [pid,p] of Object.entries(old.players[k])){
          const newer=match.players[k][pid];
          if(!newer)match.players[k][pid]=p;
          else if(p.rating!==null&&newer.rating!==null&&p.rating!==newer.rating)throw new Error('Konflik rating: '+match.matchId+'. Periksa data sebelum impor.');
          else if(newer.rating===null&&p.rating!==null)newer.rating=p.rating;
        }
      }
    }
    byId.set(match.matchId,match);
  }
  const matches=[...byId.values()].sort((a,b)=>a.timestamp-b.timestamp);
  stats.eligibleUnique=matches.length;
  for(const m of matches){
    const players=Object.values(m.players).flatMap(Object.values);
    stats.playerRecords+=players.length;
    stats.missingRatings+=players.filter(p=>p.rating===null).length;
    if(Math.max(...players.map(p=>p.secondsPlayed??0))<1200)stats.shortMatches++;
  }
  return {stats,matches};
}
