import {timingSafeEqual} from 'node:crypto';
import {normalize} from '../lib/normalize.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function validate(request,secret=process.env.ROVEN_PROBE_KEY){
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  if(!secret||secret.length<32)return json({error:'ROVEN_PROBE_KEY belum dikonfigurasi.'},503);
  const a=Buffer.from(request.headers.get('x-roven-probe-key')||''),b=Buffer.from(secret);
  if(a.length!==b.length||!timingSafeEqual(a,b))return json({error:'Kunci tidak cocok.'},401);
  if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'Gunakan JSON.'},415);
  const reader=request.body?.getReader();
  if(!reader)return json({error:'Body kosong.'},400);
  let size=0;const chunks=[];
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000){await reader.cancel();return json({error:'File maksimal 2 MB.'},413)}chunks.push(value)}
    const result=normalize(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    return json({ok:true,mode:'dry-run',writes:0,approved:0,...result});
  }catch(e){return json({error:e instanceof SyntaxError?'Format JSON tidak valid.':String(e.message).slice(0,250)},400)}
}
export default {fetch(request){return validate(request)}};
