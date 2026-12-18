export default {fetch(request){
  return Response.json({ok:true,backend:'Vercel Function',source:'disabled — EA returned HTTP 403; authorized source required',scheduler:'disabled',writes:0},{headers:{'Cache-Control':'no-store'}});
}};
