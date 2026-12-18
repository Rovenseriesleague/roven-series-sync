const prefix='roven-monitor/v1/';
export const storageConfigured=()=>!!process.env.BLOB_READ_WRITE_TOKEN;
async function read(path){
 if(!storageConfigured())return null;
 const {get}=await import('@vercel/blob');
 const r=await get(prefix+path,{access:'private',useCache:false});
 if(!r)return null;
 if(r.statusCode!==200||!r.stream)throw new Error('Storage read failed');
 return JSON.parse(await new Response(r.stream).text());
}
async function write(path,data){
 const {put}=await import('@vercel/blob');
 await put(prefix+path,JSON.stringify(data),{access:'private',allowOverwrite:true,addRandomSuffix:false,contentType:'application/json'});
}
export const loadClub=id=>read(id+'.json');
export const loadPause=()=>read('paused.json');
export const pause=reason=>write('paused.json',{paused:true,reason,at:new Date().toISOString()});
export async function saveClub(data){
 if(!storageConfigured())return false;
 const old=await loadClub(data.clubId);
 const saved=new Map((old?.matches||[]).map(m=>[m.sourceKey,m]));
 for(const m of data.matches){
  const prev=saved.get(m.sourceKey);
  if(prev&&Object.keys(m.sourceScores).some(k=>m.sourceScores[k]!==prev.sourceScores[k]))throw new Error('Stored/raw score conflict; review before update.');
  if(prev&&prev.players.some(p=>{const n=m.players.find(q=>q.clubId===p.clubId&&q.name===p.name);return n&&n.rating!==null&&p.rating!==null&&p.rating!==n.rating}))throw new Error('Stored player rating conflict; review before update.');
  if(!prev||m.players.length>=prev.players.length)saved.set(m.sourceKey,m);
 }
 await write(data.clubId+'.json',{...data,matches:[...saved.values()]});
 return true;
}
