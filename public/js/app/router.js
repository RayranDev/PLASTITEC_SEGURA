/* Hash router. */
import{vLogin}from'../admin/login.js';
import{renderPv}from'../admin/preview.js';
import{vAdmin}from'../admin/shell.js';
import{pbSync}from'./bubble.js';
import{startAuto,stopAuto}from'./carousel.js';
import{activeAlerts,campaign,iconSrc,sgsiHas}from'../domain/selectors.js';
import{$}from'../lib/util.js';
import{S}from'../state/content.js';
import{isStaff}from'../state/session.js';
import{ui}from'../state/ui.js';
import{vMissing,vNews}from'../views/article.js';
import{vAlerts,vHome,vLibrary,vTeaserLanding}from'../views/home.js';
import{startRun,vPractice,vRun}from'../views/learn.js';
import{vPoli}from'../views/poli.js';
import{vReport}from'../views/report.js';
import{vSgsi}from'../views/sgsi.js';

const navItems=()=>[['poli','Conoce a Poli'],['inicio','Noticias'],...(activeAlerts().length?[['alertas','Alertas']]:[]),...(sgsiHas()?[['sgsi','Nuestro SGSI']]:[]),['aprende','Aprende con Poli'],['guias','Guías'],['reportar','Reportar un incidente']];
export function route(){
 stopAuto();
 const [name,arg]=(location.hash.slice(1)||'inicio').split('/');let html='',cur=name;
 if(['talleres','taller','prueba'].includes(name)){location.replace('#aprende');return}
 document.documentElement.dataset.palette=S.palette;document.documentElement.dataset.campaign=campaign();
 const tz=campaign()==='teaser'&&!['admin','reportar'].includes(name);
 if(tz){html=vTeaserLanding();cur=''}
 else if(name==='admin'&&!isStaff()){html=vLogin()}
 else if(name==='admin'){html=vAdmin()}
 else if(name==='noticia')html=vNews(+arg),cur='inicio';
 else if(name==='aprende'){if(arg===undefined||arg===''){ui.run=null;html=vPractice()}else{const ti=+arg;if(!ui.run||ui.run.key!=='aprende:'+ti)startRun('journey',ti);html=vRun()}cur='aprende'}
 else if(name==='repaso'){if(!ui.run||ui.run.key!=='repaso')startRun('repaso');html=vRun();cur='aprende'}
 else if(name==='guias')html=vLibrary();
 else if(name==='reportar')html=vReport();
 else if(name==='alertas')html=vAlerts();
 else if(name==='sgsi')html=vSgsi();
 else if(name==='poli')html=vPoli();
 else if(name==='inicio')html=vHome();
 else html=vMissing();
 $('#nav').innerHTML=(isStaff()?[...navItems(),['admin','Panel']]:navItems()).filter(()=>!(campaign()==='teaser'&&!isStaff())).map(([k,v])=>`<a href="#${k}" ${k==='poli'?'class="navpoli" ':''}${cur===k?'aria-current="page"':''}>${k==='poli'?'<img src="'+iconSrc()+'" alt="">':''}${v}</a>`).join('');
 $('#adminlink').textContent=isStaff()?'Panel de administración':'Acceso del equipo de TI';
 $('#app').innerHTML=html;
 document.querySelectorAll('[data-poli-icon]').forEach(i=>{i.src=iconSrc()});
 pbSync(name);
 if(name==='admin'&&isStaff()&&ui.edit)renderPv();
 if(name==='inicio')startAuto();
}
export function rerender(keepFocus){const f=document.activeElement,key=f&&f.dataset&&f.dataset.act?`[data-act="${f.dataset.act}"]${f.dataset.v?`[data-v="${f.dataset.v}"]`:''}${f.dataset.i?`[data-i="${f.dataset.i}"]`:''}${f.dataset.id?`[data-id="${f.dataset.id}"]`:''}`:null;route();if(keepFocus&&key)$('#app').querySelector(key)?.focus()}
