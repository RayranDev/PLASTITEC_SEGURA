/* Signed-in user and role. */
import{api,setCsrfToken}from'../lib/api.js';

export const ROLE_LABEL={admin:'Administrador',editor:'Editor'};
/* Signed-in panel user ({username, role}) or null for a visitor. */
export let me=null;
export let maxUploadMb=4;

export function setSession(data){
 me=data.user||null;
 maxUploadMb=data.maxUploadMb||maxUploadMb;
 setCsrfToken(data.csrf);
}
/* True for any signed-in user (administrator or editor). */
export const isStaff=()=>me!==null;
export const hasAdminRole=()=>me?.role==='admin';

export async function signIn(username,password){
 setSession(await api('api/login',{method:'POST',json:{username,password}}));
}
