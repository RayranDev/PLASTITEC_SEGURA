/* Image library and appearance. */
import{admHead}from'./shell.js';
import{CAMPAIGNS,PAL,SEASONS,seasonAuto}from'../domain/constants.js';
import{campaign,curSeason,imgSrc,imgUrl}from'../domain/selectors.js';
import{esc}from'../lib/util.js';
import{S}from'../state/content.js';
import{maxUploadMb}from'../state/session.js';

export function imagesPage(){
 const used=id=>S.news.filter(n=>n.img===id).length+S.routes.filter(r=>r.img===id).length+S.areas.filter(a=>a.img===id).length;
 const G=[['pose','Poli en acción'],['season','Temporadas'],['icon','Poli solo e íconos']];
 const builtin=i=>!i.file.startsWith('uploads/');
 return admHead('Imágenes','Imágenes de Poli','Estas imágenes se pueden usar en noticias, guías, rutas y áreas. Eliges la imagen dentro de cada editor.')
 +G.map(([g,l])=>{const L=S.images.filter(i=>i.group===g);return L.length?`<h2 class="adm-h2">${l}</h2><div class="imggrid">${L.map(i=>`<div class="imgcard"><img class="${g==='icon'?'ic':''}" src="${esc(imgUrl(i.file))}" alt="" loading="lazy" decoding="async"><label>Nombre<input data-img-label="${esc(i.id)}" maxlength="60" value="${esc(i.label)}"></label><span class="meta">${used(i.id)} ${used(i.id)===1?'contenido la usa':'contenidos la usan'}${builtin(i)?'':' · agregada por ti'}</span>${builtin(i)?'':`<button type="button" class="danger" data-act="img-rm" data-img="${esc(i.id)}">Quitar de la biblioteca</button>`}</div>`).join('')}</div>`:''}).join('')
 +`<h2 class="adm-h2">Agregar otra imagen</h2><form class="ed imgadd" data-form="imgadd"><p class="meta">Sube una imagen PNG, JPG, WebP o GIF de máximo ${maxUploadMb} MB. Mejor en PNG o WebP, de unos 900 píxeles de ancho. Cualquiera en la red puede abrirla: no subas información confidencial.</p><label>Archivo<input name="file" type="file" required accept="image/png,image/jpeg,image/webp,image/gif"></label><label>Nombre para mostrar<input name="label" required maxlength="60"></label><label>Tipo<select name="group"><option value="pose">Poli en acción</option><option value="season">Temporada</option><option value="icon">Poli solo o ícono</option></select></label><div class="actions"><button class="primary" type="submit">Subir a la biblioteca</button></div></form>`}
export function lookPage(){
 const cur=curSeason(),isAuto=!SEASONS.some(x=>x.k===S.season),td=SEASONS.find(x=>x.k===seasonAuto());
 const prev=s=>`<span class="sprev"><img class="a${s.art?'':' ic'}" src="${esc(s.art?imgSrc(s.art):imgSrc('transparente'))}" alt="">${s.art?`<img class="i" src="${esc(imgSrc(s.icon))}" alt="">`:''}</span>`;
 const opt=(k,label,when,s,pressed,extra)=>`<button type="button" class="seasoncard" data-act="season" data-v="${k}" aria-pressed="${pressed}">${prev(s)}<b>${label}</b><span class="meta">${when}</span>${extra||''}</button>`;
 return admHead('Apariencia','Apariencia','Los colores del portal y la temporada de Poli. Los cambios se ven al instante en el portal.')
 +`<h2 class="adm-h2">Modo de la portada</h2><p>Define qué protagoniza la portada según la etapa de la campaña de Poli. Nada cambia solo: el cambio lo haces tú, y puedes volver al modo anterior.</p><div class="seasons" role="group" aria-label="Modo de la portada">${CAMPAIGNS.map(c=>`<button type="button" class="seasoncard" data-act="campaign" data-v="${c.k}" aria-pressed="${campaign()===c.k}"><b>${c.label}</b><span class="meta">${c.desc}</span></button>`).join('')}</div><div class="actions" style="margin-top:12px">${S.campaignPrev?`<button type="button" data-act="campaign-undo">↩ Volver al modo anterior (${esc((CAMPAIGNS.find(c=>c.k===S.campaignPrev)||{}).label||'')})</button>`:''}<a href="#inicio">Ver la portada ›</a></div>`
 +`<h2 class="adm-h2">Paleta de colores</h2><div class="swatch" role="group" aria-label="Paleta">${Object.entries(PAL).map(([k,v])=>`<button type="button" data-act="pal" data-v="${k}" aria-pressed="${S.palette===k}" class="${S.palette===k?'primary':''}">${v}</button>`).join('')}</div>`
 +`<h2 class="adm-h2">Temporada de Poli</h2><p>Ahora el portal muestra: <b>${esc(cur.label)}</b> (${isAuto?'automática según la fecha':'elegida a mano'}). Cambia la imagen grande de la portada y el ícono pequeño de Poli en todo el portal.</p><div class="seasons" role="group" aria-label="Temporada">${opt('auto','Automática según la fecha','Hoy corresponde: '+esc(td.label),td,isAuto,'')}${SEASONS.map(s=>opt(s.k,esc(s.label),esc(s.when),s,!isAuto&&S.season===s.k,s.k===td.k?'<span class="badge pub">Corresponde a hoy</span>':'')).join('')}</div>`}
