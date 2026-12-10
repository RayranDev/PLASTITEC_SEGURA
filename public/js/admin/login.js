/* Sign-in form and expired-session dialog. */
import{onSessionLost}from'../lib/api.js';
import{hideNotice,toast}from'../lib/notify.js';
import{$,esc}from'../lib/util.js';
import{signIn}from'../state/session.js';
import{ui}from'../state/ui.js';

export function vLogin(){return `<form class="login" data-form="login"><h1 style="font-size:28px;letter-spacing:-.04em">Acceso de administración</h1><p class="meta">Solo para quien gestiona los contenidos.</p><label>Usuario<input name="u" autocomplete="username" maxlength="40" required></label><label>Contraseña<input name="p" type="password" autocomplete="current-password" maxlength="128" required></label>${ui.loginErr?`<p class="err" role="alert">${esc(ui.loginErr)}</p>`:''}<button class="primary" type="submit">Ingresar</button><p class="meta">¿Olvidaste tu contraseña? Pide a un administrador del portal que la restablezca.</p></form>`}

/* Sign-in dialog shown over the panel when the session expires, so an open form is not lost. */
export function initRelogin(){
 const dialog=$('#relogin'),form=$('#reloginForm'),error=$('#reloginErr');
 onSessionLost(()=>{if(!dialog.open){form.reset();error.hidden=true;dialog.showModal()}});
 $('#reloginClose').addEventListener('click',()=>dialog.close());
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const data=new FormData(form);
  try{
   await signIn(String(data.get('u')),String(data.get('p')));
   dialog.close();
   hideNotice();
   toast('Sesión restablecida. Vuelve a guardar tu cambio.');
  }catch(failure){error.textContent=failure.message;error.hidden=false}
 });
}
