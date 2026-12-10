import{admHead}from'./shell.js';
import{rerender}from'../app/router.js';
import{api}from'../lib/api.js';
import{hideNotice,showNotice,toast}from'../lib/notify.js';
import{esc,today}from'../lib/util.js';
import{S,prepareImport,replaceContent}from'../state/content.js';
import{ROLE_LABEL,me}from'../state/session.js';

/* Panel pages backed by their own API endpoints: users, activity log, content backup and own password. */
const sys={users:null,audit:null,versions:null,resetFor:null,pending:{}};
export function resetSystemData(){sys.users=sys.audit=sys.versions=sys.resetFor=null}

function fetchList(key,path){
 if(sys.pending[key])return;
 sys.pending[key]=true;
 api(path).then(data=>{sys[key]={items:data.items}},error=>{sys[key]={error:error.message}}).finally(()=>{sys.pending[key]=false;if(location.hash==='#admin')rerender()});
}
function listState(key,path,render){
 if(!sys[key]){fetchList(key,path);return '<p role="status" class="meta">Cargando…</p>'}
 if(sys[key].error)return `<p class="err" role="alert">${esc(sys[key].error)}</p>`;
 return sys[key].items.map(render).join('')||'<p class="meta">No hay registros todavía.</p>';
}
const fmtTime=ms=>ms?new Date(ms).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'}):'Nunca';
const passwordInput=(name,label,autocomplete='new-password')=>`<label>${label}<input type="password" name="${name}" autocomplete="${autocomplete}" minlength="${autocomplete==='current-password'?1:12}" maxlength="128" required></label>`;

function userRow(u){
 const self=u.username===me.username;
 const actions=self?'<span class="meta">Es tu cuenta</span>':`<button type="button" data-act="user-reset" data-id="${u.id}">Restablecer contraseña</button><button type="button" class="${u.disabled?'':'danger'}" data-act="user-toggle" data-id="${u.id}" data-v="${u.disabled?'enable':'disable'}">${u.disabled?'Habilitar':'Deshabilitar'}</button>`;
 const reset=sys.resetFor===u.id?`<form class="ed" data-form="user-reset" data-id="${u.id}">${passwordInput('password',`Nueva contraseña para ${esc(u.username)} (mínimo 12 caracteres)`)}<div class="actions"><button class="primary" type="submit">Guardar contraseña</button><button type="button" data-act="user-reset-cancel">Cancelar</button></div></form>`:'';
 return `<div class="row"><div><span class="badge ${u.disabled?'draft':'pub'}">${u.disabled?'Deshabilitado':'Activo'}</span><span class="badge">${ROLE_LABEL[u.role]}</span><br><b>${esc(u.username)}</b><br><span class="meta">Último ingreso: ${fmtTime(u.lastLoginAt)}</span></div><div class="acts">${actions}</div></div>${reset}`;
}
export function usersPage(){
 return admHead('Usuarios','Usuarios del panel','Cada persona entra con su propio usuario. El editor gestiona contenidos; el administrador además gestiona usuarios, la apariencia, el modo de portada y el canal de reporte.')
 +listState('users','api/admin/users',userRow)
 +`<h2 class="adm-h2">Crear usuario</h2><form class="ed" data-form="user-new"><label>Usuario (minúsculas, números, punto o guion)<input name="username" autocomplete="off" minlength="3" maxlength="40" pattern="[a-z0-9][a-z0-9._\\-]{2,39}" required></label><label>Rol<select name="role"><option value="editor">Editor</option><option value="admin">Administrador</option></select></label>${passwordInput('password','Contraseña inicial (mínimo 12 caracteres)')}<p class="meta">Entrégala por un canal seguro y pide que la cambie al entrar, en «Mi contraseña».</p><div class="actions"><button class="primary" type="submit">Crear usuario</button></div></form>`;
}

const AUDIT_LABEL={'login':'Ingreso','login.failed':'Ingreso fallido','login.locked':'Ingreso bloqueado','logout':'Salida','content.save':'Cambio de contenido','upload':'Carga de imagen','user.create':'Usuario creado','user.password':'Contraseña restablecida','user.disable':'Usuario deshabilitado','user.enable':'Usuario habilitado','password.change':'Cambio de contraseña propia'};
export function auditPage(){
 return admHead('Registro de actividad','Registro de actividad','Los últimos ingresos y cambios hechos en el panel.')
 +listState('audit','api/admin/audit',e=>`<div class="row"><div><span class="badge">${esc(AUDIT_LABEL[e.action]||e.action)}</span><b>${esc(e.username||'—')}</b>${e.detail?` · ${esc(e.detail)}`:''}<br><span class="meta">${fmtTime(e.at)} · ${esc(e.ip||'local')}</span></div></div>`);
}

export function dataPage(){
 return admHead('Contenido y respaldo','Contenido y respaldo','Descarga una copia del contenido, carga una exportada antes o vuelve a una versión anterior.')
 +`<h2 class="adm-h2">Exportar</h2><p class="meta">Incluye noticias, guías, rutas, áreas, SGSI, mensajes de Poli y apariencia. No incluye los archivos de imágenes subidas: esos van en la copia de seguridad del servidor.</p><div class="actions"><button type="button" class="primary" data-act="export">Exportar contenido (JSON)</button></div>`
 +`<h2 class="adm-h2">Importar</h2><form class="ed" data-form="import"><p class="meta">Reemplaza todo el contenido actual. La versión actual queda en el historial.</p><label>Archivo JSON<input type="file" name="file" accept="application/json,.json" required></label><div class="actions"><button class="primary" type="submit">Importar contenido (JSON)</button></div></form>`
 +`<h2 class="adm-h2">Versiones anteriores</h2>`
 +listState('versions','api/admin/versions',(v,i)=>`<div class="row"><div><b>Versión ${v.rev}</b>${i===0?' <span class="badge pub">Actual</span>':''}<br><span class="meta">${fmtTime(v.createdAt)} · ${esc(v.createdBy)}</span></div><div class="acts">${i===0?'':`<button type="button" data-act="restore" data-id="${v.rev}">Restaurar</button>`}</div></div>`);
}

export function accountPage(){
 return admHead('Mi contraseña','Mi contraseña',`Estás usando la cuenta <b>${esc(me.username)}</b>. Al cambiar la contraseña se cierran tus otras sesiones.`)
 +`<form class="ed" data-form="password">${passwordInput('current','Contraseña actual','current-password')}${passwordInput('next','Contraseña nueva (mínimo 12 caracteres)')}${passwordInput('repeat','Repite la contraseña nueva')}<div class="actions"><button class="primary" type="submit">Cambiar contraseña</button></div></form>`;
}

async function exportContent(){
 const blob=new Blob([JSON.stringify({format:'plastitec-segura',exportedAt:new Date().toISOString(),content:S},null,1)],{type:'application/json'});
 const link=document.createElement('a');
 link.href=URL.createObjectURL(blob);
 link.download=`plastitec-segura-contenido-${today()}.json`;
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

/* Runs a user-management request, reports the outcome and refreshes the list. */
async function userRequest(path,json,message){
 try{
  await api(path,{method:'POST',json});
  hideNotice();toast(message);resetSystemData();rerender();
 }catch(error){showNotice(error.message)}
}

export async function systemAction(action,button){
 const id=+button.dataset.id;
 if(action==='user-reset'){sys.resetFor=id;return rerender()}
 if(action==='user-reset-cancel'){sys.resetFor=null;return rerender()}
 if(action==='user-toggle'){
  const disabled=button.dataset.v==='disable';
  return userRequest(`api/admin/users/${id}/status`,{disabled},disabled?'Usuario deshabilitado.':'Usuario habilitado.');
 }
 if(action==='export')return exportContent();
 if(action==='restore'){
  if(!window.confirm(`¿Restaurar la versión ${id}? Reemplaza el contenido actual, que queda en el historial.`))return;
  try{
   const version=await api(`api/admin/versions/${id}`);
   if(await replaceContent(version.content,'Versión restaurada.')){resetSystemData();rerender()}
  }catch(error){showNotice(error.message)}
 }
}

export async function systemSubmit(kind,form){
 const data=new FormData(form),text=name=>String(data.get(name)||'');
 if(kind==='user-new')return userRequest('api/admin/users',{username:text('username').trim(),role:text('role'),password:text('password')},'Usuario creado.');
 if(kind==='user-reset')return userRequest(`api/admin/users/${+form.dataset.id}/password`,{password:text('password')},'Contraseña restablecida.');
 if(kind==='password'){
  if(text('next')!==text('repeat')){hideNotice();return toast('Las contraseñas nuevas no coinciden.')}
  try{
   await api('api/password',{method:'POST',json:{current:text('current'),next:text('next')}});
   form.reset();hideNotice();toast('Contraseña cambiada.');
  }catch(error){showNotice(error.message)}
  return;
 }
 if(kind==='import'){
  const file=data.get('file');
  try{
   const doc=prepareImport(JSON.parse(await file.text()));
   if(!window.confirm('Esto reemplaza todo el contenido actual del portal. ¿Quieres continuar?'))return;
   if(await replaceContent(doc,'Contenido importado.')){resetSystemData();rerender()}
  }catch(error){showNotice(error instanceof SyntaxError?'El archivo no es un JSON válido.':error.message)}
 }
}
