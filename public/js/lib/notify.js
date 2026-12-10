/* Toast messages and the persistent error bar. */
import{$}from'./util.js';

let toastTimer;
export const toast=message=>{const t=$('#toast');t.textContent=message;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3200)};

export function showNotice(message,{reload=false}={}){
 $('#noticeText').textContent=message;
 $('#noticeReload').hidden=!reload;
 $('#notice').hidden=false;
}
export const hideNotice=()=>{$('#notice').hidden=true};

export function showSaveError(error){
 if(error.status===409)showNotice('Otra persona guardó cambios mientras editabas. Tu cambio NO se guardó. Copia lo que hayas escrito, recarga la página y vuelve a aplicarlo.',{reload:true});
 else if(error.code==='unauthenticated'||error.code==='csrf')showNotice('Tu sesión venció. Tu cambio NO se guardó. Inicia sesión de nuevo y vuelve a guardar.');
 else showNotice(`El cambio NO se guardó. ${error.message}`);
}

export function initNotice(){
 $('#noticeClose').addEventListener('click',hideNotice);
 $('#noticeReload').addEventListener('click',()=>location.reload());
}
