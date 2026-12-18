import {timingSafeEqual} from 'node:crypto';
export function auth(r,key=process.env.ROVEN_PROBE_KEY,header='x-roven-probe-key'){
 if(!key||key.length<32)return false;
 const a=Buffer.from(r.headers.get(header)||''),b=Buffer.from(key);
 return a.length===b.length&&timingSafeEqual(a,b)
}
export const json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}});
