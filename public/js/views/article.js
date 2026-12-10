/* News article and not-found page. */
import{SEV}from'../domain/constants.js';
import{readMin,relatedOf,tagsOf}from'../domain/selectors.js';
import{esc,fmt}from'../lib/util.js';
import{S}from'../state/content.js';
import{isStaff}from'../state/session.js';
import{card,figHtml,poliSay}from'./components.js';
import{richText}from'./rich-text.js';

export function articleHtml(n,draft){
 const alert=n.cat==='Alerta de seguridad',tg=tagsOf(n),rel=relatedOf(n),upd=n.updated&&n.updated!==n.date?` · Actualizado ${fmt(n.updated)}`:'';
 return `<article class="paper"><a href="#inicio">‹ Volver a noticias</a><span class="tag" style="color:var(--mid)">${esc(n.cat)} · ${fmt(n.date)}${upd}${draft?' · Borrador':''}</span>${alert&&SEV[n.sev]?` <span class="badge sev-${n.sev}">Alerta ${SEV[n.sev].toLowerCase()}</span>`:''}<h1>${esc(n.title)}</h1><p class="standfirst">${esc(n.summary)}</p><p class="meta">${readMin(n.body)} min de lectura${n.by?` · Responsable: ${esc(n.by)}`:''}</p>${figHtml(n.img)}${n.source?`<p class="meta">Fuente: ${/^https?:\/\//.test(n.url||'')?`<a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.source)} ↗</a>`:esc(n.source)}</p>`:''}<div class="body rich">${richText(n.body,t=>poliSay('Qué hacer',t,'ok'))}</div>${n.rec?poliSay('Qué puedes hacer tú',esc(n.rec),'ok'):''}${alert?`<p class="meta">¿Lo viste en tu puesto? <a href="#reportar">Repórtalo a TI ›</a></p>`:''}${tg.length?`<p>${tg.map(g=>`<span class="badge">${esc(g)}</span>`).join('')}</p>`:''}${rel.length?`<h2 style="font-size:22px;letter-spacing:-.03em;margin-top:24px">Para seguir leyendo</h2><div class="grid">${rel.map(x=>card(x)).join('')}</div>`:''}<div class="actions"><a class="primary" href="#aprende">Aprender con Poli</a></div></article>`}
export function vNews(id){const n=S.news.find(x=>x.id===id&&(x.pub||isStaff()));if(!n)return vMissing();return articleHtml(n,!n.pub)}
export function vMissing(){return `<div class="paper"><h1>No encontramos esa página</h1><a class="primary" href="#inicio">Volver al inicio</a></div>`}
