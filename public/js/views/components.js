/* Markup shared by several views. */
import{SEV,STAGES}from'../domain/constants.js';
import{curSeason,iconSrc,imgById,imgSrc,imgUrl}from'../domain/selectors.js';
import{esc,fmt}from'../lib/util.js';
import{S}from'../state/content.js';
import{getProg}from'../state/progress.js';
import{isStaff}from'../state/session.js';

export function artImg(id){const i=id&&imgById(id);if(i)return `<img class="${i.group==='icon'?'':'scene'}" src="${esc(imgUrl(i.file))}" alt="">`;const s=curSeason();return s.art?`<img class="scene" src="${esc(imgSrc(s.art))}" alt="">`:`<img src="${esc(imgSrc('transparente')||'assets/poli-transparente.png')}" alt="">`}
const cimg=id=>imgSrc(id)?`<span class="cimg"><img src="${esc(imgSrc(id))}" alt="" loading="lazy" decoding="async"></span>`:'';
export const figHtml=(id,small,alt)=>imgSrc(id)?`<figure class="fig${small?' sm':''}"><img src="${esc(imgSrc(id))}" alt="${esc(alt||'')}" loading="lazy" decoding="async"></figure>`:'';
export const tipImg=id=>imgSrc(id)?`<img class="tipimg" src="${esc(imgSrc(id))}" alt="" loading="lazy" decoding="async">`:'';
export const rimg=id=>imgSrc(id)?`<img class="rimg" src="${esc(imgSrc(id))}" alt="" loading="lazy" decoding="async">`:'';
export function card(n,lead){return `<a class="card${lead?' lead':''}" data-cat="${esc(n.cat)}" href="#noticia/${n.id}"><span class="band"></span>${cimg(n.img)}<span class="in"><span class="tag">${esc(n.cat)}</span>${n.cat==='Alerta de seguridad'&&SEV[n.sev]?`<span class="badge sev-${n.sev}">${SEV[n.sev]}</span>`:''}<h3>${esc(n.title)}</h3><span>${esc(n.summary)}</span><span class="meta">${fmt(n.date)}</span></span></a>`}
export const poliSay=(title,text,tone='')=>`<div class="say ${tone}" role="status"><span class="logo"><img src="${iconSrc()}" alt="Poli"></span><div class="bubble"><span class="who">Poli dice</span>${title?`<b>${title}</b>`:''}<p>${text}</p></div></div>`;
export const guideLink=(id,label,pre='')=>{const n=S.news.find(x=>x.id===id&&(x.pub||isStaff()));return n?`${pre}<a href="#noticia/${n.id}">${label}</a>`:''};
export const stepper=ph=>`<ol class="stepper" aria-label="Etapas de la ruta">${STAGES.map(([k,l],i)=>`<li class="${STAGES.findIndex(s=>s[0]===ph)>i||ph==='done'?'done':''}" ${k===ph?'aria-current="step"':''}><span>${i+1}</span>${l}</li>`).join('')}</ol>`;
export function topicCard(r,i){const done=getProg()[r.id];return `<a class="card act" data-cat="${done?'Consejo':'Campaña'}" href="#aprende/${r.id}"><span class="band"></span>${cimg(r.img)}<span class="in"><span class="pill">${done?'✓ Completada':'Ruta '+(i+1)}</span><h3>${esc(r.k)}</h3><span>${esc(r.intro)}</span><span class="meta">5 etapas · unos 10 minutos · sin notas</span></span></a>`}
export function areaBox(a){return `<div class="areabox">${figHtml(a.img)}<div class="scene"><b>Qué se hace aquí</b><p>${esc(a.what)}</p></div>${poliSay('Qué podría salir mal',esc(a.risk),'no')}${poliSay('Lo que sí puedes hacer',esc(a.habit),'ok')}<p class="meta">Son situaciones imaginadas para pensar; no describen incidentes reales de la empresa.${guideLink(a.guide,'Leer la guía relacionada ›',' ')}</p></div>`}
export const bullets=l=>`<ul style="margin:6px 0 0;padding-left:20px;display:grid;gap:6px">${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
