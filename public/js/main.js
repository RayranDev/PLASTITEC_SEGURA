import{adminAction,adminChange,adminInput,adminSubmit}from'./admin/actions.js';
import{initRelogin}from'./admin/login.js';
import{resetSystemData}from'./admin/system.js';
import{initBubble}from'./app/bubble.js';
import{initMenu}from'./app/menu.js';
import{publicAction}from'./app/public-actions.js';
import{route}from'./app/router.js';
import{api}from'./lib/api.js';
import{initNotice}from'./lib/notify.js';
import{$,esc}from'./lib/util.js';
import{loadContent}from'./state/content.js';
import{setSession}from'./state/session.js';
import{confirmDiscard,ui}from'./state/ui.js';

/* Entry point: loads the session and content from the server, then starts the router. */
let currentHash=location.hash;
let started=false;

function bindEvents(){
 const app=$('#app');
 app.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;publicAction(a,b,v);adminAction(a,b,v)});
 app.addEventListener('submit',e=>{e.preventDefault();adminSubmit(e)});
 app.addEventListener('change',adminChange);
 app.addEventListener('input',adminInput);
 app.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.closest('form.ed[data-draft]'))e.preventDefault()});
 window.addEventListener('hashchange',()=>{
  if(!confirmDiscard()){history.replaceState(null,'',currentHash||'#admin');return}
  currentHash=location.hash;
  if(!/^#(aprende\/|repaso)/.test(location.hash))ui.run=null;
  ui.edit=null;ui.delId=null;
  resetSystemData();
  route();
  window.scrollTo(0,0);
  if(started)$('#app').focus({preventScroll:true});
 });
 $('.skip').addEventListener('click',e=>{e.preventDefault();app.focus()});
 window.addEventListener('beforeunload',e=>{if(ui.dirty){e.preventDefault();e.returnValue=''}});
}

function showLoadError(error){
 $('#app').innerHTML=`<div class="paper"><h1>No pudimos cargar el portal</h1><p>${esc(error.message)}</p><button type="button" class="primary" id="retry">Reintentar</button></div>`;
 $('#retry').addEventListener('click',()=>location.reload());
}

async function start(){
 initNotice();
 try{
  setSession(await api('api/session'));
  await loadContent();
 }catch(error){return showLoadError(error)}
 bindEvents();
 initBubble();
 initMenu();
 initRelogin();
 route();
 started=true;
}

start();
