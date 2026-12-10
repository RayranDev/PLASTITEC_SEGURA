/* Read-only queries over the content document. */
import{CAMPAIGNS,SEASONS,seasonAuto}from'./constants.js';
import{S}from'../state/content.js';

export const imgById=id=>(S.images||[]).find(i=>i.id===id)||null;
/* Built-in images live in assets/, uploaded ones are served from uploads/. */
export const imgUrl=file=>file.startsWith('uploads/')?file:'assets/'+file;
export const imgSrc=id=>{const i=imgById(id);return i?imgUrl(i.file):''};
export const curSeason=()=>SEASONS.find(x=>x.k===S.season)||SEASONS.find(x=>x.k===seasonAuto());
export const iconSrc=()=>imgSrc(curSeason().icon)||'assets/poli-transparente.png';
export const liveNews=()=>S.news.filter(n=>n.pub).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
export const campaign=()=>CAMPAIGNS.some(c=>c.k===S.campaign)?S.campaign:'normal';
export const activeAlerts=()=>liveNews().filter(n=>n.cat==='Alerta de seguridad');
export const readMin=b=>Math.max(1,Math.round(String(b||'').split(/\s+/).filter(Boolean).length/200));
export const tagsOf=n=>String(n.tags||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,6);
export const relatedOf=n=>liveNews().filter(x=>x.id!==n.id&&(x.cat===n.cat||tagsOf(x).some(g=>tagsOf(n).includes(g)))).slice(0,3);
export const parseDocs=txt=>String(txt||'').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(x=>x[0]).slice(0,40).map(x=>({t:x[0],area:x[1]||'',url:/^https?:\/\/[^\s]+$/.test(x[2]||'')?x[2]:''}));
export const sgsiHas=()=>S.sgsi.sections.some(s=>s.pub&&s.body)||parseDocs(S.sgsi.docs).length>0;
export const liveRoutes=()=>S.routes.filter(r=>r.pub);
export const routeById=id=>S.routes.find(r=>r.id===id&&r.pub);
export const liveAreas=()=>S.areas.filter(a=>a.pub);
export const repasoPool=()=>liveRoutes().flatMap(r=>r.qs.filter(q=>q.kind==='prueba').map(q=>({...q,topic:r.k,guide:r.guide})));
export const isG=n=>n.cat==='Guía'||n.cat==='Consejo';
