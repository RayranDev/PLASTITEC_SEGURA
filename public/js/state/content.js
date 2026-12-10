/* Content document: loading and persistence. */
import{api}from'../lib/api.js';
import{hideNotice,showSaveError,toast}from'../lib/notify.js';
import{clone}from'../lib/util.js';
import{isStaff}from'./session.js';

/* Shared content document. The server is the only store; this is the in-memory copy. */
export let S=null;
let revision=0;
let saving=false;

/* The public document omits editorial-only keys; fill them so views can rely on them. */
const withDefaults=doc=>({inboxSkip:[],nextId:1000,campaignPrev:null,...doc});

export async function loadContent(){
 const data=await api(isStaff()?'api/admin/content':'api/content');
 S=withDefaults(data.content);
 revision=data.rev;
}

export const nid=()=>S.nextId++;

/* Applies a change and persists it. If the server rejects it, the in-memory copy is restored
   and the caller keeps its form open, so nothing is lost silently. */
export async function commit(mutate,okMessage){
 if(saving){toast('Espera un momento: hay un guardado en curso.');return false}
 saving=true;
 const before=clone(S);
 try{
  mutate();
  const result=await api('api/admin/content',{method:'POST',json:{rev:revision,content:S}});
  revision=result.rev;
  hideNotice();
  if(okMessage)toast(okMessage);
  return true;
 }catch(error){
  S=before;
  showSaveError(error);
  return false;
 }finally{saving=false}
}

/* Builds a full document from an exported file (this portal or the demo's browser storage). */
export function prepareImport(raw){
 const source=raw&&raw.content?raw.content:raw;
 if(!source||!Array.isArray(source.news)||!Array.isArray(source.routes))throw new Error('El archivo no tiene el contenido del portal (faltan noticias o rutas).');
 const out={};
 Object.keys(S).forEach(key=>{out[key]=source[key]===undefined?S[key]:source[key]});
 const known=new Set((out.images||[]).map(image=>image.id));
 out.images=[...out.images,...S.images.filter(image=>!known.has(image.id))];
 return out;
}

/* Replaces the whole document (import or version restore). */
export const replaceContent=(doc,message)=>commit(()=>{S=doc},message);
