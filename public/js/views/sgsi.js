/* Information security management system page. */
import{parseDocs,sgsiHas}from'../domain/selectors.js';
import{richText}from'./rich-text.js';
import{esc}from'../lib/util.js';
import{S}from'../state/content.js';
import{isStaff}from'../state/session.js';

export function sgsiHtml(d,drafts){
 const secs=d.sections.filter(s=>drafts||(s.pub&&s.body)),docs=parseDocs(d.docs),dar=/^https?:\/\/[^\s]+$/.test(d.daruma||'')?d.daruma:'';
 return `<article class="paper"><span class="tag" style="color:var(--mid)">Nuestro SGSI</span><h1>Cómo cuidamos la información de Plastitec</h1><p class="meta">El sistema de gestión de seguridad de la información (SGSI) explicado en palabras sencillas, a partir de la política de seguridad de TI aprobada por la gerencia. El contenido lo revisan y aprueban TI y Calidad.</p>${secs.map(s=>`<details class="sgsi-sec" open><summary>${esc(s.k)}${s.pub?'':' · Borrador'}</summary>${s.body?`<div class="body rich">${richText(s.body)}</div>`:'<p class="meta">Aún sin contenido.</p>'}</details>`).join('')}${docs.length||dar?`<h2 style="font-size:24px;letter-spacing:-.03em;margin-top:26px">Documentación autorizada</h2><p class="meta">Los documentos vigentes se consultan en el gestor documental de la empresa.</p>${docs.length?`<ul class="sgsi-docs">${docs.map(x=>`<li>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.t)} ↗</a>`:esc(x.t)}${x.area?` <span class="meta">· ${esc(x.area)}</span>`:''}</li>`).join('')}</ul>`:''}${dar?`<div class="actions"><a class="primary" href="${esc(dar)}" target="_blank" rel="noopener noreferrer">Abrir el gestor documental ↗</a></div>`:''}`:''}<p class="meta" style="margin-top:22px">¿Viste algo que no te parece seguro? <a href="#reportar">Repórtalo a TI ›</a></p></article>`}
export function vSgsi(){if(!sgsiHas()&&!isStaff())return `<div class="paper"><h1>Nuestro SGSI</h1><p>Estamos preparando esta sección con TI y Calidad. Muy pronto estará aquí.</p><a class="primary" href="#inicio">Volver al inicio</a></div>`;return sgsiHtml(S.sgsi,isStaff())}
