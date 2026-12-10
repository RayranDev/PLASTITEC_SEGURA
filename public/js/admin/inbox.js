/* Weekly news inbox. */
import{admHead}from'./shell.js';
import{rerender}from'../app/router.js';
import{api}from'../lib/api.js';
import{esc,fmt,hid,today}from'../lib/util.js';
import{S}from'../state/content.js';
import{isStaff}from'../state/session.js';
import{ui}from'../state/ui.js';

export async function loadInbox(force){
 if(ui.inbox.state==='loading')return;
 ui.inbox.state='loading';if(ui.tab==='inbox')rerender();
 try{
  const j=await api('api/admin/inbox'+(force?'?refresh=1':''));
  if(!Array.isArray(j.items))throw new Error('formato inesperado');
  ui.inbox={state:'ok',items:j.items.filter(x=>x&&x.title&&/^https?:\/\//.test(x.link||'')).map(x=>({...x,hid:hid(x.link),date:String(x.date||'').slice(0,10)||today()})),errors:j.errors||[],fetchedAt:j.fetchedAt||'',src:'Todas',why:''};
 }catch(e){ui.inbox={state:'error',items:[],errors:[],fetchedAt:'',src:'Todas',why:e.message}}
 if(ui.tab==='inbox'&&!ui.edit&&isStaff()&&location.hash==='#admin')rerender();
}
export function inboxPage(){
 if(ui.inbox.state==='idle')setTimeout(()=>loadInbox(),0);
 const busy=ui.inbox.state==='loading'||ui.inbox.state==='idle';
 const head=admHead('Bandeja semanal','Bandeja semanal','Titulares reales de fuentes de confianza sobre ciberseguridad. Elige los que le sirvan al equipo, conviértelos en noticia y escríbelos con tus palabras. Nada se publica solo.',`<button type="button" class="primary big" data-act="inbox-refresh" ${busy?'disabled':''}>↻ Actualizar</button>`);
 if(busy)return head+'<p role="status" class="meta">Buscando noticias en las fuentes…</p>';
 const all=ui.inbox.items,left=all.filter(x=>!S.inboxSkip.includes(x.hid)),srcs=[...new Set(left.map(x=>x.source))];
 const shown=left.filter(x=>ui.inbox.src==='Todas'||x.source===ui.inbox.src);
 let when='';try{when=ui.inbox.fetchedAt?new Date(ui.inbox.fetchedAt).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'}):''}catch{}
 const unreachable=ui.inbox.state==='error'||(!all.length&&ui.inbox.errors.length>0);
 const note=unreachable
  ?`<div class="sim" role="alert"><b>No se pudo conectar con las fuentes.</b><span>El servidor no logró consultar las fuentes de noticias (la red o el proxy de la empresa pueden impedirlo). El resto del portal funciona con normalidad: puedes escribir las noticias a mano o avisar a TI.</span></div>`
  :`<p class="meta">Actualizado ${esc(when||'ahora')} · ${all.length} titulares de los últimos 30 días${ui.inbox.errors.length?` · no respondieron: ${esc(ui.inbox.errors.map(e=>e.source).join(', '))}`:''}.</p>`;
 const chips=srcs.length>1?`<div class="chips" role="group" aria-label="Filtrar por fuente">${['Todas',...srcs].map(s=>`<button type="button" data-act="inbox-src" data-v="${esc(s)}" aria-pressed="${ui.inbox.src===s}">${esc(s)}</button>`).join('')}</div>`:'';
 const cards=shown.map(x=>`<article class="inb"><span class="tag" style="color:var(--mid);justify-self:start">${esc(x.source)} · ${fmt(x.date)}</span><b>${esc(x.title)}</b>${x.summary?`<span>${esc(x.summary)}</span>`:''}<div class="actions"><button type="button" class="primary" data-act="inbox-add" data-h="${esc(x.hid)}">Convertir en noticia</button>${x.link?`<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Ver la fuente ↗</a>`:''}<button type="button" data-act="inbox-skip" data-h="${esc(x.hid)}">Descartar</button></div></article>`).join('');
 const skipped=all.length-left.length;
 return head+note+chips+(cards||(unreachable?'':'<p class="meta" style="padding:14px 0">No quedan titulares por revisar.</p>'))+(skipped?`<div class="actions" style="margin-top:14px"><button type="button" data-act="inbox-reset">Mostrar los ${skipped} descartados</button></div>`:'')}
