/* Content listings with search and row actions. */
import{admHead}from'./shell.js';
import{routeOk}from'../domain/routes-model.js';
import{imgSrc,isG}from'../domain/selectors.js';
import{esc}from'../lib/util.js';
import{S}from'../state/content.js';
import{ui}from'../state/ui.js';

const rowBtns=(kind,id,pub,o={})=>ui.delId===kind+id?`<span class="err">¿Eliminar?</span><button class="danger" data-act="del-ok" data-k="${kind}" data-id="${id}">Sí, eliminar</button><button data-act="del-no">Cancelar</button>`:`<button data-act="edit-${kind}" data-id="${id}">Editar</button>${o.mv?`<button data-act="mv-up" data-k="${kind}" data-id="${id}" aria-label="Subir" ${o.first?'disabled':''}>↑</button><button data-act="mv-dn" data-k="${kind}" data-id="${id}" aria-label="Bajar" ${o.last?'disabled':''}>↓</button>`:''}${o.dup?`<button data-act="dup-${kind}" data-id="${id}">Duplicar</button>`:''}<button data-act="pub-${kind}" data-id="${id}">${pub?'Pasar a borrador':'Publicar'}</button><button class="danger" data-act="del" data-k="${kind}" data-id="${id}">Eliminar</button>`;
const thumb=id=>imgSrc(id)?`<img class="rthumb" src="${esc(imgSrc(id))}" alt="" loading="lazy" decoding="async">`:'';
const LISTDEF={
 news:{t:'Noticias',d:'Lo que se ve en la portada y en el carrusel. Incluye también las guías y los consejos.',b:'<button type="button" class="primary big" data-act="new-news">＋ Nueva noticia</button><button type="button" class="big" data-act="new-news" data-cat="Alerta de seguridad">＋ Nueva alerta</button>'},
 guides:{t:'Guías',d:'Consulta rápida para el puesto de trabajo. Las rutas y las áreas pueden enlazarlas como «guía relacionada».',b:'<button type="button" class="primary big" data-act="new-news" data-cat="Guía">＋ Nueva guía</button>'},
 routes:{t:'Rutas de aprendizaje',d:'Cada ruta es un recorrido completo: por qué importa, casos para decidir, ideas para llevar, repaso y compromiso. El orden de la lista es el del portal.',b:'<button type="button" class="primary big" data-act="new-routes">＋ Nueva ruta</button>'},
 areas:{t:'Áreas de la planta',d:'Es la sección «Tu área en la cadena de Plastitec» de Aprende con Poli. El orden de la lista es el de los botones.',b:'<button type="button" class="primary big" data-act="new-areas">＋ Nueva área</button>'}};
export function rowsFor(tk){
 const q=ui.admQ.trim().toLowerCase(),ok=(t,p)=>(!q||String(t).toLowerCase().includes(q))&&(ui.admSt==='all'||(ui.admSt==='pub')===!!p);
 let rows=[];
 if(tk==='news'||tk==='guides')rows=[...S.news].filter(n=>tk==='news'||isG(n)).filter(n=>ok(n.title,n.pub)).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).map(n=>`<div class="row"><div class="rmain">${thumb(n.img)}<div><span class="badge ${n.pub?'pub':'draft'}">${n.pub?'Publicado':'Borrador'}</span><span class="badge">${esc(n.cat)}</span>${n.featured?'<span class="badge">Carrusel</span>':''}<br><b>${esc(n.title)}</b></div></div><div class="acts">${rowBtns('news',n.id,n.pub,{dup:1})}</div></div>`);
 else if(tk==='routes'){const n=S.routes.length;rows=S.routes.map((r,i)=>({r,i})).filter(({r})=>ok(r.k,r.pub)).map(({r,i})=>{const c=r.qs.filter(x=>x.kind==='taller').length;return `<div class="row"><div class="rmain">${thumb(r.img)}<div><span class="badge ${r.pub?'pub':'draft'}">${r.pub?'Publicada':'Borrador'}</span><span class="badge">${c} casos · ${r.qs.length-c} de repaso</span>${routeOk(r)?'':'<span class="badge draft">Incompleta</span>'}<br><b>${esc(r.k)}</b></div></div><div class="acts">${rowBtns('routes',r.id,r.pub,{mv:1,dup:1,first:i===0,last:i===n-1})}</div></div>`})}
 else{const n=S.areas.length;rows=S.areas.map((a,i)=>({a,i})).filter(({a})=>ok(a.k,a.pub)).map(({a,i})=>`<div class="row"><div class="rmain">${thumb(a.img)}<div><span class="badge ${a.pub?'pub':'draft'}">${a.pub?'Publicada':'Borrador'}</span><br><b>${esc(a.k)}</b></div></div><div class="acts">${rowBtns('areas',a.id,a.pub,{mv:1,dup:1,first:i===0,last:i===n-1})}</div></div>`)}
 return rows.join('')||'<p class="meta" style="padding:14px 0">No hay nada con ese filtro. Prueba otra búsqueda o crea uno nuevo.</p>'}
export function listPage(tk){
 const d=LISTDEF[tk];
 return admHead(d.t,d.t,d.d,d.b)+`<div class="toolbar"><label class="srch"><span class="sr">Buscar por título</span><input id="admq" type="search" placeholder="Buscar por título…" value="${esc(ui.admQ)}" autocomplete="off"></label><div class="chips" role="group" aria-label="Estado">${[['all','Todas'],['pub','Publicadas'],['draft','Borradores']].map(([k,l])=>`<button type="button" data-act="adm-st" data-v="${k}" aria-pressed="${ui.admSt===k}">${l}</button>`).join('')}</div></div><div id="admlist">${rowsFor(tk)}</div>`}
