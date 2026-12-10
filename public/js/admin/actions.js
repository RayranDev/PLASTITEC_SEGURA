import{renderChk}from'./editors.js';
import{loadInbox}from'./inbox.js';
import{rowsFor}from'./lists.js';
import{renderPv}from'./preview.js';
import{resetSystemData,systemAction,systemSubmit}from'./system.js';
import{rerender,route}from'../app/router.js';
import{CAMPAIGNS,CATS,GREET,SEV}from'../domain/constants.js';
import{blankArea,blankQ,blankRoute,cleanRoute,routeChecks,routeOk}from'../domain/routes-model.js';
import{campaign,imgById}from'../domain/selectors.js';
import{api}from'../lib/api.js';
import{hideNotice,showNotice,toast}from'../lib/notify.js';
import{$,clipS,clone,fx,getPath,mailOk,setPath,today}from'../lib/util.js';
import{S,commit,loadContent,nid}from'../state/content.js';
import{isStaff,signIn}from'../state/session.js';
import{confirmDiscard,ui}from'../state/ui.js';

/* Event handlers for the panel. Every content change goes through commit(). */
const DRAFT_FORMS=['news','routes','areas','sgsi','report','poli'];
const touch=()=>{ui.dirty=true};

async function save(mutate,message,focus){if(await commit(mutate,message))rerender(focus)}

/* Saves an editor form; on failure the form stays open with everything the user typed. */
async function saveForm(mutate,message){
 if(await commit(mutate,message)){ui.edit=null;ui.dirty=false;route()}
}

function openEditor(tabName,editor,preview){
 if(!confirmDiscard())return false;
 if(tabName)ui.tab=tabName;
 ui.edit=editor;ui.pvTab=preview;ui.pvQ=0;ui.pvAnswer=null;ui.delId=null;
 rerender();
 return true;
}

async function signOut(){
 if(!confirmDiscard())return;
 try{await api('api/logout',{method:'POST'})}catch(error){if(error.code!=='unauthenticated')return showNotice(error.message)}
 location.hash='#inicio';
 location.reload();
}

export function adminAction(a,b,v){
 if(!isStaff())return;
 const id=+b.dataset.id;
 if(a==='tab'){if(!confirmDiscard())return;ui.tab=v;ui.edit=null;ui.delId=null;ui.admQ='';ui.admSt='all';ui.pvTab=v==='poli'?'g':'article';resetSystemData();hideNotice();rerender(true);window.scrollTo(0,0);return}
 if(a==='adm-st'){ui.admSt=v;return rerender(true)}
 if(a==='pick-img'){const box=b.closest('.imgpick'),inp=box&&box.querySelector('input[type=hidden]');if(!inp)return;inp.value=b.dataset.id||'';box.querySelectorAll('[data-act=pick-img]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(inp.dataset.p&&ui.edit&&ui.edit.d)setPath(ui.edit.d,inp.dataset.p,inp.value);touch();renderPv();return}
 if(a==='season')return save(()=>{S.season=v},'Temporada actualizada.',true);
 if(a==='pal')return save(()=>{S.palette=v},'Paleta actualizada.',true);
 if(a==='campaign'){if(!CAMPAIGNS.some(c=>c.k===v)||v===campaign())return;return save(()=>{S.campaignPrev=campaign();S.campaign=v},'Modo de portada cambiado. Puedes volver al anterior cuando quieras.',true)}
 if(a==='campaign-undo'){if(!S.campaignPrev)return;return save(()=>{const x=S.campaign;S.campaign=S.campaignPrev;S.campaignPrev=x},'Volviste al modo anterior de la portada.',true)}
 if(a==='img-rm')return save(()=>{S.images=S.images.filter(i=>i.id!==b.dataset.img)},'Imagen quitada de la biblioteca.');
 if(a==='inbox-refresh'){ui.inbox.state='idle';loadInbox(true);return}
 if(a==='inbox-src'){ui.inbox.src=v;return rerender(true)}
 if(a==='inbox-skip')return save(()=>{S.inboxSkip=[...S.inboxSkip,b.dataset.h].slice(-400)},'');
 if(a==='inbox-reset')return save(()=>{S.inboxSkip=[]},'');
 if(a==='inbox-add'){const x=ui.inbox.items.find(i=>i.hid===b.dataset.h);if(!x)return;openEditor('news',{k:'news',id:0,cat:'Actualidad',pre:{title:clipS(x.title,80),summary:clipS(x.summary||'',160),source:String(x.source||''),url:x.link||'',body:''}},'article');return}
 if(a==='logout')return signOut();
 if(a==='new-news'){openEditor(b.dataset.cat==='Guía'?'guides':'news',{k:'news',id:0,cat:b.dataset.cat||null},'article');return}
 if(a==='new-routes'||a==='new-areas'){const k=a.slice(4);openEditor(k,{k,id:null,d:k==='routes'?blankRoute():blankArea()},'card');return}
 if(a==='edit-news'){openEditor(null,{k:'news',id},S.news.find(x=>x.id===id)?.featured?'slide':'article');return}
 if(a==='edit-routes'||a==='edit-areas'){const k=a.slice(5);openEditor(null,{k,id,d:clone(S[k].find(x=>x.id===id))},'card');return}
 if(a==='cancel'){ui.edit=null;ui.delId=null;ui.dirty=false;hideNotice();return rerender()}
 if(a==='pub-news'||a==='pub-routes'||a==='pub-areas'){const k=a.slice(4),it=S[k].find(x=>x.id===id);if(!it.pub&&k==='routes'){const bad=routeChecks(it).find(x=>!x.ok);if(bad){toast('Antes de publicar: '+bad.t+'.');return}}if(!it.pub&&k==='areas'&&!(fx(it.what)&&fx(it.risk)&&fx(it.habit))){toast('Antes de publicar: completa qué se hace, el riesgo y el hábito.');return}const next=!it.pub;return save(()=>{S[k].find(x=>x.id===id).pub=next},next?'Publicado en el portal.':'Pasó a borrador: ya no se ve en el portal.',true)}
 if(a==='mv-up'||a==='mv-dn'){const k=b.dataset.k,i=S[k].findIndex(x=>x.id===id),j=a==='mv-up'?i-1:i+1;if(i<0||j<0||j>=S[k].length)return;return save(()=>{const arr=S[k];[arr[i],arr[j]]=[arr[j],arr[i]]},'Orden guardado.',true)}
 if(a==='dup-routes'||a==='dup-news'||a==='dup-areas'){const k=a.slice(4);if(!S[k].some(x=>x.id===id))return;return save(()=>{const arr=S[k],r=arr.find(x=>x.id===id),c=clone(r);c.id=nid();c.pub=false;if(k==='routes'){c.k+=' (copia)';c.qs.forEach(q=>{q.id=nid()})}else if(k==='news'){c.title+=' (copia)';c.date=today();c.featured=false}else c.k+=' (copia)';arr.splice(arr.indexOf(r)+1,0,c)},'Duplicado como borrador.')}
 if(a==='del'){ui.delId=b.dataset.k+id;return rerender(true)}
 if(a==='del-no'){ui.delId=null;return rerender()}
 if(a==='del-ok'){const k=b.dataset.k;return commit(()=>{S[k]=S[k].filter(x=>x.id!==id)},'Eliminado.').then(ok=>{if(ok){ui.delId=null;rerender()}})}
 /* draft editors: lists, questions, options */
 if(a==='l-add'){const arr=getPath(ui.edit.d,b.dataset.path);arr.push('');touch();rerender();$('#app').querySelector(`[data-p="${b.dataset.path}.${arr.length-1}"]`)?.focus();renderChk();return}
 if(a==='l-up'||a==='l-dn'||a==='l-rm'){const path=b.dataset.path,arr=getPath(ui.edit.d,path),i=+b.dataset.i,j=a==='l-up'?i-1:i+1;if(a==='l-rm')arr.splice(i,1);else{if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]]}touch();rerender();$('#app').querySelector(a==='l-rm'?`[data-act="l-add"][data-path="${path}"]`:`[data-act="${a}"][data-path="${path}"][data-i="${j}"]`)?.focus();renderChk();return}
 if(a==='q-add'){const qs=ui.edit.d.qs;qs.push(blankQ(b.dataset.kind));ui.pvTab='q';ui.pvQ=qs.length-1;ui.pvAnswer=null;touch();rerender();$('#app').querySelector(`[data-p="qs.${qs.length-1}.title"]`)?.focus();return}
 if(a==='q-up'||a==='q-dn'){const qs=ui.edit.d.qs,i=+b.dataset.q,j=a==='q-up'?i-1:i+1;if(j<0||j>=qs.length)return;[qs[i],qs[j]]=[qs[j],qs[i]];ui.pvQ=j;touch();rerender();$('#app').querySelector(`[data-act="${a}"][data-q="${j}"]`)?.focus();return}
 if(a==='q-rm'){ui.delId='q'+b.dataset.q;return rerender()}
 if(a==='q-rm-ok'){const qs=ui.edit.d.qs;qs.splice(+b.dataset.q,1);ui.delId=null;ui.pvQ=Math.max(0,Math.min(ui.pvQ,qs.length-1));ui.pvAnswer=null;touch();rerender();renderChk();return}
 if(a==='o-add'){const q=ui.edit.d.qs[+b.dataset.q];if(q.options.length>=4)return;q.options.push(['','']);touch();rerender();$('#app').querySelector(`[data-p="qs.${b.dataset.q}.options.${q.options.length-1}.0"]`)?.focus();renderChk();return}
 if(a==='o-rm'){const q=ui.edit.d.qs[+b.dataset.q],j=+b.dataset.o;if(q.options.length<=2)return;q.options.splice(j,1);if(q.right===j)q.right=-1;else if(q.right>j)q.right--;ui.pvAnswer=null;touch();rerender();renderChk();return}
 return systemAction(a,b);
}

async function submitLogin(d){
 try{
  await signIn(String(d.get('u')),String(d.get('p')));
  await loadContent();
  ui.loginErr='';ui.tab='home';
 }catch(error){ui.loginErr=error.message}
 route();
}

async function addImage(form,d){
 const file=d.get('file'),label=String(d.get('label')||'').trim(),group=['pose','season','icon'].includes(d.get('group'))?d.get('group'):'pose';
 if(!file||!file.size)return toast('Elige un archivo de imagen.');
 let uploaded;
 try{uploaded=await api('api/admin/uploads',{method:'POST',file})}
 catch(error){return showNotice(`No se pudo subir la imagen. ${error.message}`)}
 if(await commit(()=>{S.images.push({id:'img'+nid(),file:uploaded.file,label:label||file.name.slice(0,60),group})},'Imagen agregada a la biblioteca.')){form.reset();rerender()}
}

export function adminSubmit(e){
 const f=e.target,k=f.dataset.form,d=new FormData(f),pub=e.submitter?.value==='pub';
 if(k==='login')return submitLogin(d);
 if(!isStaff())return;
 const done=pub?'Publicado en el portal.':'Borrador guardado. No se ve en el portal.',live='Cambios guardados. Ya se ven en el portal.';
 if(k==='imgadd')return addImage(f,d);
 if(k==='news'){const t=String(d.get('title')).trim(),s=String(d.get('summary')).trim(),bd=String(d.get('body')).trim();if(!t||!s||!bd)return toast('Completa título, resumen y contenido.');const rec={title:t,cat:CATS.includes(d.get('cat'))?d.get('cat'):'Consejo',summary:s,body:bd,featured:d.get('featured')==='on',source:String(d.get('source')).trim(),url:/^https?:\/\/[^\s]+$/.test(String(d.get('url')).trim())?String(d.get('url')).trim():'',img:imgById(String(d.get('img')||''))?String(d.get('img')):'',rec:String(d.get('rec')||'').trim(),sev:Object.hasOwn(SEV,d.get('sev'))?String(d.get('sev')):'',by:String(d.get('by')||'').trim(),tags:String(d.get('tags')||'').trim(),pub};return saveForm(()=>{const ex=S.news.find(x=>x.id===ui.edit.id);if(ex){Object.assign(ex,rec);if(pub)ex.updated=today()}else S.news.unshift({id:nid(),date:today(),...rec})},done)}
 if(k==='routes'){const r=cleanRoute(ui.edit.d);if(!r.k)return toast('Ponle un nombre a la ruta.');if(pub&&!routeOk(r))return toast('Completa la lista de verificación para publicar.');r.pub=pub;return saveForm(()=>{const i=S.routes.findIndex(x=>x.id===ui.edit.id);if(i>=0)S.routes[i]=r;else{r.id=nid();S.routes.push(r)}},done)}
 if(k==='areas'){const a={...ui.edit.d};['k','what','risk','habit'].forEach(x=>{a[x]=fx(a[x])});if(!a.k)return toast('Ponle un nombre al área.');if(pub&&!(a.what&&a.risk&&a.habit))return toast('Completa qué se hace, qué podría salir mal y lo que sí se puede hacer.');a.pub=pub;return saveForm(()=>{const i=S.areas.findIndex(x=>x.id===ui.edit.id);if(i>=0)S.areas[i]=a;else{a.id=nid();S.areas.push(a)}},done)}
 if(k==='sgsi'){const g=ui.edit.d,dar=String(g.daruma||'').trim(),docs=String(g.docs||'').trim();const bad=g.sections.find(s=>s.pub&&!String(s.body||'').trim());if(bad)return toast('Escribe el texto de «'+bad.k+'» antes de publicarla.');if(dar&&!/^https?:\/\/[^\s]+$/.test(dar))return toast('El enlace al gestor documental debe empezar por http:// o https://');const ln=docs.split('\n').map(l=>l.split('|').map(x=>x.trim())).find(x=>x[0]&&x[2]&&!/^https?:\/\/[^\s]+$/.test(x[2]));if(ln)return toast('Revisa el enlace del documento «'+ln[0]+'»: debe empezar por http:// o https://');return saveForm(()=>{S.sgsi={daruma:dar,docs,sections:g.sections.map(s=>({id:s.id,k:s.k,hint:s.hint,body:String(s.body||'').trim(),pub:!!s.pub}))}},live)}
 if(k==='report'){const r=ui.edit.d,em=String(r.email||'').trim(),u=String(r.url||'').trim();if(!mailOk(em))return toast('Escribe un correo válido.');if(u&&!/^https?:\/\/[^\s]+$/.test(u))return toast('El enlace debe empezar por http:// o https://');return saveForm(()=>{S.report={email:em,url:u}},live)}
 if(k==='poli'){const p=ui.edit.d;return saveForm(()=>{S.poli={bubble:!!p.bubble,greeting:fx(p.greeting)||GREET,tips:(p.tips||[]).map(fx).filter(Boolean)}},live)}
 return systemSubmit(k,f);
}

export function adminChange(e){
 const t=e.target;
 if(!t.dataset||!t.dataset.imgLabel)return;
 const i=imgById(t.dataset.imgLabel);
 if(!i)return;
 const id=i.id,label=t.value.trim()||i.label;
 t.value=label;
 commit(()=>{imgById(id).label=label},'Nombre guardado.');
}

let lastPing=0;
/* Typing for a long time must not let the idle session expire. */
function keepSessionAlive(){
 if(!isStaff()||Date.now()-lastPing<300000)return;
 lastPing=Date.now();
 api('api/session').catch(()=>{});
}

export function adminInput(e){
 const t=e.target;
 if(t.id==='admq'){ui.admQ=t.value;const l=document.getElementById('admlist');if(l)l.innerHTML=rowsFor(ui.tab);return}
 const f=t.closest&&t.closest('form.ed');
 if(!f)return;
 keepSessionAlive();
 if(!DRAFT_FORMS.includes(f.dataset.form))return;
 touch();
 const p=t.dataset&&t.dataset.p;
 if(p&&ui.edit&&ui.edit.d){let v=t.type==='checkbox'?t.checked:t.value;if(t.dataset.num)v=v===''?null:+v;setPath(ui.edit.d,p,v)}
 renderPv();
 if(f.dataset.form==='routes')renderChk();
}
