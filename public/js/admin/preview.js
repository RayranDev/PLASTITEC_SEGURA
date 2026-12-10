/* Live previews of the editors. */
import{CATS,GREET,SEV}from'../domain/constants.js';
import{iconSrc}from'../domain/selectors.js';
import{esc,fmt,fx,today}from'../lib/util.js';
import{ui}from'../state/ui.js';
import{articleHtml}from'../views/article.js';
import{areaBox,artImg,bullets,card,figHtml,poliSay,topicCard}from'../views/components.js';
import{reportHtml}from'../views/report.js';
import{sgsiHtml}from'../views/sgsi.js';

const PH={title:'Aquí aparecerá el título',summary:'Aquí aparecerá el resumen.',body:'Aquí aparecerá el contenido.'};
function readNews(f){const d=new FormData(f);const s=k=>String(d.get(k)||'').trim();return{id:0,title:s('title'),cat:CATS.includes(d.get('cat'))?d.get('cat'):'Consejo',summary:s('summary'),body:s('body'),featured:d.get('featured')==='on',img:s('img'),rec:s('rec'),sev:SEV[d.get('sev')]?d.get('sev'):'',by:s('by'),tags:s('tags'),source:s('source'),url:/^https?:\/\//.test(s('url'))?s('url'):'',date:today(),pub:true}}
function slidePreview(n){return `<section class="carousel" aria-hidden="true"><article class="slide on" data-cat="${esc(n.cat)}"><div class="copy"><span class="tag">${esc(n.cat)} · ${fmt(n.date)}</span><h2>${esc(n.title)}</h2><p>${esc(n.summary)}</p><a class="primary" href="#">Leer ahora</a></div><div class="art">${artImg(n.img)}</div></article><div class="ctrl"><span style="font-size:13px;opacity:.75">Así se verá en la portada</span></div></section>`}
const pbHtml=(text,tip)=>`<div class="pbstage"><div class="pb"><span class="pb-msg"><b>${tip?'Consejo de Poli':'Poli'}</b><span>${esc(text)}</span></span><span class="pb-av"><img src="${iconSrc()}" alt=""></span></div></div>`;
function poliPv(d){
 const tips=(d.tips||[]).map(fx).filter(Boolean),tabs=[['g','Saludo'],...tips.map((x,i)=>[String(i),'Frase '+(i+1)])];
 const sel=tabs.some(x=>x[0]===ui.pvTab)?ui.pvTab:'g';
 const text=sel==='g'?(fx(d.greeting)||GREET):tips[+sel];
 return `<div class="pvtabs" role="group" aria-label="Mensaje a ver">${tabs.map(([k,l])=>`<button type="button" data-act="pv-tab" data-v="${k}" aria-pressed="${sel===k}">${l}</button>`).join('')}</div>${d.bubble?'':'<p class="err">La burbuja está desactivada: no aparecerá en el portal.</p>'}${pbHtml(text,sel!=='g')}<p class="meta">Así se ve en la esquina inferior derecha. En el portal se alterna entre el saludo y las frases, y se detiene si la persona pasa el cursor por encima. Quien lo prefiera puede cerrarla.</p>`}
function areaPv(d){
 const a={...d,k:fx(d.k)||'Nombre del área',what:fx(d.what)||'Aquí aparecerá lo que se hace en el área.',risk:fx(d.risk)||'Aquí aparecerá lo que podría salir mal.',habit:fx(d.habit)||'Aquí aparecerá lo que sí se puede hacer.'};
 return `<div class="paper" style="margin:0;max-width:none"><h2 style="font-size:24px;letter-spacing:-.03em">Tu área en la cadena de Plastitec</h2><div class="chips"><button type="button" aria-pressed="true" tabindex="-1">${esc(a.k)}</button></div>${areaBox(a)}</div>`}
function questionPv(q,topic){
 const opts=q.options.map((o,j)=>({t:o[0],j})).filter(x=>fx(x.t));
 const ans=ui.pvAnswer!==null&&opts.some(x=>x.j===ui.pvAnswer)?ui.pvAnswer:null,ok=ans!==null&&ans===q.right;
 const good=opts.some(x=>x.j===q.right);
 const fb=ans===null?'':!good?`<p class="err">Marca cuál es la respuesta correcta para ver el mensaje de Poli.</p>`:poliSay(ok?'Buena decisión':'Veamos esta decisión',esc(fx(q.options[ans][1])||'Escribe aquí la explicación de Poli.'),ok?'ok':'no');
 return `<div class="paper" style="margin:0;max-width:none"><span class="tag" style="color:var(--mid)">${q.kind==='taller'?'Decide con Poli · caso':'Repaso · una sola oportunidad'} · ${esc(topic)}</span><h2 style="font-size:28px;letter-spacing:-.03em">${esc(fx(q.title)||PH.title)}</h2><div class="scene"><span class="meta">Situación imaginada</span><p>${esc(fx(q.scene)||'Aquí aparecerá la situación.')}</p></div><h3 style="font-size:20px">${esc(fx(q.prompt)||'Aquí aparecerá la pregunta.')}</h3><div class="options">${opts.length?opts.map(x=>`<button type="button" data-act="pv-answer" data-i="${x.j}" aria-pressed="${ans===x.j}">${esc(x.t)}</button>`).join(''):'<p class="meta">Escribe al menos dos respuestas.</p>'}</div>${fb}</div><p class="meta">Prueba las respuestas para ver lo que dirá Poli. En el portal el orden de las respuestas se mezcla en cada intento.</p>`}
function routePv(d){
 const T={...d,k:fx(d.k)||'Nombre de la ruta',intro:fx(d.intro)||'Aquí aparecerá la introducción.'};
 const L=a=>(a||[]).map(fx).filter(Boolean),tabs=[['card','Tarjeta'],['lesson','Lección'],['q','Pregunta'],['commit','Compromiso']];
 const tv=tabs.some(x=>x[0]===ui.pvTab)?ui.pvTab:'card';let c='';
 if(tv==='card')c=`<div class="grid" style="grid-template-columns:minmax(0,340px)">${topicCard(T,0)}</div><p class="meta">Así se verá en la lista de Aprende con Poli.</p>`;
 else if(tv==='lesson')c=`<div class="paper" style="margin:0;max-width:none"><span class="tag" style="color:var(--mid)">Ruta · ${esc(T.k)}</span><h1 style="font-size:28px;letter-spacing:-.03em">¿Por qué me importa?</h1>${figHtml(d.img,true)}${poliSay('',esc(fx(d.why)||'Aquí aparecerá lo que dice Poli.'))}<div class="scene"><b>Lo que está en juego</b>${L(d.impacts).length?bullets(L(d.impacts)):'<p class="meta">Agrega lo que está en juego.</p>'}</div><h2 style="font-size:22px">Ideas para llevar</h2><div class="scene">${L(d.lesson).length?bullets(L(d.lesson)):'<p class="meta">Agrega al menos una idea.</p>'}</div></div>`;
 else if(tv==='q'){if(!d.qs.length)c='<p class="meta" style="padding:12px">Agrega una pregunta para verla aquí.</p>';else{const i=Math.min(ui.pvQ,d.qs.length-1);c=`<div class="chips" role="group" aria-label="Pregunta a ver">${d.qs.map((q,k)=>`<button type="button" data-act="pv-q" data-i="${k}" aria-pressed="${k===i}" aria-label="Pregunta ${k+1}">${k+1}</button>`).join('')}</div>${questionPv(d.qs[i],T.k)}`}}
 else c=`<div class="paper" style="margin:0;max-width:none"><span class="tag" style="color:var(--mid)">Ruta · ${esc(T.k)}</span><h1 style="font-size:28px;letter-spacing:-.03em">Mi compromiso</h1>${poliSay('','Saber algo es el primer paso; hacerlo es el importante. Elige las frases con las que te comprometes (al menos una).')}<div class="options">${L(d.commits).map(x=>`<span class="pvopt">☐ ${esc(x)}</span>`).join('')||'<p class="meta">Agrega al menos un compromiso.</p>'}</div><p class="meta">En el portal este paso solo se abre después de acertar todo el repaso.</p></div>`;
 return `<div class="pvtabs" role="group" aria-label="Qué parte ver">${tabs.map(([k,l])=>`<button type="button" data-act="pv-tab" data-v="${k}" aria-pressed="${tv===k}">${l}</button>`).join('')}</div><div>${c}</div>`}
export function renderPv(){
 const box=document.getElementById('pv'),f=document.querySelector('#app form.ed');if(!box||!f)return;
 const kind=f.dataset.form,note=m=>`<div class="pvnote"><b>Vista previa en vivo</b> · ${m}</div>`;
 if(kind==='news'){
  const r=readNews(f),n={...r,title:r.title||PH.title,summary:r.summary||PH.summary,body:r.body||PH.body};
  const tabs=[['slide','Carrusel'],['card','Tarjeta'],['article','Artículo']];
  const content=ui.pvTab==='slide'?(r.featured?slidePreview(n):'<p class="meta" style="padding:12px">Esta noticia no saldrá en el carrusel. Marca «Mostrar en el carrusel de portada» para verla aquí.</p>'):ui.pvTab==='card'?`<div class="grid" style="grid-template-columns:minmax(0,340px)">${card(n)}</div>`:articleHtml(n,true);
  box.innerHTML=note('Así lo verá el equipo. Nadie más lo ve hasta que publiques.')+`<div class="pvtabs" role="group" aria-label="Dónde se verá">${tabs.map(([k,l])=>`<button type="button" data-act="pv-tab" data-v="${k}" aria-pressed="${ui.pvTab===k}">${l}</button>`).join('')}</div><div>${content}</div>`}
 else if(kind==='routes')box.innerHTML=note('Así lo verá el equipo. Nadie más lo ve hasta que publiques.')+routePv(ui.edit.d);
 else if(kind==='areas')box.innerHTML=note('Así lo verá el equipo. Nadie más lo ve hasta que publiques.')+areaPv(ui.edit.d);
 else if(kind==='poli')box.innerHTML=note('Así se verá la burbuja. Los cambios se aplican al guardar.')+poliPv(ui.edit.d)
 else if(kind==='sgsi')box.innerHTML=note('Así lo verá el equipo. Los borradores solo los ves tú.')+sgsiHtml(ui.edit.d,true)
 else if(kind==='report')box.innerHTML=note('Así lo verá el equipo. Los cambios se aplican al guardar.')+reportHtml(ui.edit.d)}
