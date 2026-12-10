/* Panel layout, overview and tab dispatch. */
import{areaEditor,newsEditor,poliEditor,reportEditor,routeEditor,sgsiEditor}from'./editors.js';
import{inboxPage}from'./inbox.js';
import{imagesPage,lookPage}from'./library.js';
import{listPage}from'./lists.js';
import{accountPage,auditPage,dataPage,usersPage}from'./system.js';
import{SEASONS}from'../domain/constants.js';
import{curSeason,isG}from'../domain/selectors.js';
import{clone,esc}from'../lib/util.js';
import{S}from'../state/content.js';
import{ROLE_LABEL,hasAdminRole,me}from'../state/session.js';
import{ui}from'../state/ui.js';

const cnt=a=>({t:a.length,d:a.filter(x=>!x.pub).length});
function admCounts(){return{news:cnt(S.news),guides:cnt(S.news.filter(isG)),routes:cnt(S.routes),areas:cnt(S.areas)}}
const ADMIN_ONLY_TABS=['report','look','users','audit','data'];
function admSide(){
 const c=admCounts(),admin=hasAdminRole(),it=(k,l,x)=>`<button type="button" data-act="tab" data-v="${k}" ${ui.tab===k?'aria-current="page"':''}><span>${l}</span>${x?`<span class="cnt" aria-label="${x.t} en total${x.d?', '+x.d+' en borrador':''}">${x.t}${x.d?` · ${x.d} borr.`:''}</span>`:''}</button>`;
 return `<aside class="adm-side"><p class="adm-brand"><span class="tag">Panel de TI</span></p><nav aria-label="Secciones de administración">${it('home','Inicio')}<span class="grp">Contenido</span>${it('news','Noticias',c.news)}${it('guides','Guías',c.guides)}${it('routes','Rutas de aprendizaje',c.routes)}${it('areas','Áreas',c.areas)}${it('sgsi','Nuestro SGSI')}<span class="grp">Portal</span>${it('poli','Burbuja de Poli')}${admin?it('report','Reportar incidente'):''}${it('images','Imágenes')}${admin?it('look','Apariencia'):''}<span class="grp">Entrada</span>${it('inbox','Bandeja semanal')}${admin?`<span class="grp">Administración</span>${it('users','Usuarios')}${it('audit','Registro de actividad')}${it('data','Contenido y respaldo')}`:''}<span class="grp">Cuenta</span>${it('account','Mi contraseña')}</nav><div class="adm-foot"><span class="meta">${esc(me.username)} · ${ROLE_LABEL[me.role]}</span><a href="#inicio">Ver el portal ›</a><button type="button" data-act="logout">Cerrar sesión</button></div></aside>`}
export function admHead(crumb,title,desc,btn){return `<div class="adm-head"><div><p class="crumb"><button type="button" class="linkbtn" data-act="tab" data-v="home">Panel</button> › <span aria-current="page">${crumb}</span></p><h1>${title}</h1>${desc?`<p class="meta">${desc}</p>`:''}</div>${btn||''}</div>`}
export function crumbBar(label,cur){return `<p class="crumb crumbbar"><button type="button" class="linkbtn" data-act="tab" data-v="home">Panel</button> › <button type="button" class="linkbtn" data-act="cancel">${label}</button> › <span aria-current="page">${cur}</span> <button type="button" class="back" data-act="cancel">‹ Volver a ${label}</button></p>`}
function admHome(){
 const c=admCounts(),cur=curSeason(),isAuto=!SEASONS.some(x=>x.k===S.season),admin=hasAdminRole();
 const ovCard=(k,l,x)=>`<button type="button" class="ovcard" data-act="tab" data-v="${k}"><span class="ovn">${x.t}</span><b>${l}</b><span class="meta">${x.t-x.d} publicadas · ${x.d} en borrador</span></button>`;
 return admHead('Inicio','Gestiona el portal','Aquí creas y editas todo lo que ve el equipo. Cada pieza tiene vista previa antes de publicar.')
 +`<h2 class="adm-h2">Crear algo nuevo</h2><div class="quick"><button type="button" class="primary big" data-act="new-news">＋ Nueva noticia</button><button type="button" class="primary big" data-act="new-news" data-cat="Guía">＋ Nueva guía</button><button type="button" class="primary big" data-act="new-routes">＋ Nueva ruta de aprendizaje</button><button type="button" class="big" data-act="new-areas">＋ Nueva área</button></div>`
 +`<h2 class="adm-h2">Resumen</h2><div class="ovgrid">${ovCard('news','Noticias',c.news)}${ovCard('guides','Guías',c.guides)}${ovCard('routes','Rutas',c.routes)}${ovCard('areas','Áreas',c.areas)}</div>`
 +`<h2 class="adm-h2">El portal hoy</h2><div class="ovgrid">${admin?`<button type="button" class="ovcard" data-act="tab" data-v="look"><b>Temporada: ${esc(cur.label)}</b><span class="meta">${isAuto?'Automática según la fecha':'Elegida a mano'}</span></button>`:''}<button type="button" class="ovcard" data-act="tab" data-v="poli"><b>Burbuja de Poli</b><span class="meta">${S.poli.bubble!==false?'Activada · '+(S.poli.tips||[]).length+' frases':'Desactivada'}</span></button><button type="button" class="ovcard" data-act="tab" data-v="inbox"><b>Bandeja semanal</b><span class="meta">Noticias reales de fuentes de confianza</span></button><button type="button" class="ovcard" data-act="tab" data-v="images"><b>Imágenes</b><span class="meta">${S.images.length} en la biblioteca</span></button></div>`}
const SECTION_FORMS=['poli','report','sgsi'];
function draftFor(kind){if(!ui.edit||ui.edit.k!==kind)ui.edit={k:kind,id:null,d:clone(S[kind])};return ui.edit.d}
export function vAdmin(){
 if(ADMIN_ONLY_TABS.includes(ui.tab)&&!hasAdminRole())ui.tab='home';
 const editing=!!(ui.edit&&!SECTION_FORMS.includes(ui.edit.k));
 const open=kind=>ui.edit&&ui.edit.k===kind;
 const pages={
  home:admHome,
  news:()=>open('news')?newsEditor({...(S.news.find(x=>x.id===ui.edit.id)||{cat:ui.edit.cat,...(ui.edit.pre||{})})}):listPage(ui.tab),
  guides:()=>pages.news(),
  routes:()=>open('routes')?crumbBar('Rutas de aprendizaje',ui.edit.id===null?'Nueva ruta':'Editar ruta')+routeEditor(ui.edit.d):listPage('routes'),
  areas:()=>open('areas')?crumbBar('Áreas',ui.edit.id===null?'Nueva área':'Editar área')+areaEditor(ui.edit.d):listPage('areas'),
  poli:()=>admHead('Burbuja de Poli','Burbuja de Poli','El mensaje flotante de la esquina del portal: invita a conocer a Poli y, de vez en cuando, muestra una frase de ciberseguridad.')+poliEditor(draftFor('poli')),
  sgsi:()=>admHead('Nuestro SGSI','Nuestro SGSI','Contenido institucional para el equipo. Nada se publica hasta que marques la sección; deja los borradores aquí hasta tener la aprobación de TI y Calidad.')+sgsiEditor(draftFor('sgsi')),
  report:()=>admHead('Reportar incidente','Reportar un incidente','Los canales oficiales para que el equipo reporte situaciones sospechosas: el correo de soporte y CAIT.')+reportEditor(draftFor('report')),
  images:imagesPage,
  look:lookPage,
  inbox:inboxPage,
  users:usersPage,
  audit:auditPage,
  data:dataPage,
  account:accountPage
 };
 const body=(pages[ui.tab]||admHome)();
 return `<div class="adm${editing?' editing':''}">${admSide()}<section class="adm-main" aria-label="Contenido del panel">${body}</section></div>`}
