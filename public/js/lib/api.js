/* Fetch wrapper for the portal API (CSRF token and error normalization). */
let csrfToken='';
let onLost=()=>{};
export const setCsrfToken=token=>{csrfToken=token||''};
export const onSessionLost=handler=>{onLost=handler};

class ApiError extends Error{
 constructor(status,code,message){super(message);this.status=status;this.code=code}
}

async function send(path,{method='GET',json,file}={}){
 const headers={accept:'application/json'};
 let body;
 if(json!==undefined){headers['content-type']='application/json';body=JSON.stringify(json)}
 if(file){headers['content-type']=file.type||'application/octet-stream';body=file}
 if(method!=='GET'&&csrfToken)headers['x-csrf-token']=csrfToken;
 let res;
 try{res=await fetch(path,{method,headers,body,credentials:'same-origin',cache:'no-store'})}
 catch{throw new ApiError(0,'network','No hay conexión con el servidor. Revisa la red e intenta de nuevo.')}
 const data=await res.json().catch(()=>null);
 if(!res.ok||data===null)throw new ApiError(res.status,data?.error?.code||'bad_response',data?.error?.message||`El servidor respondió con un error (${res.status}).`);
 return data;
}

/* A stale CSRF token (sign-in from another tab) is refreshed once; an expired session opens the sign-in dialog. */
export async function api(path,options){
 try{return await send(path,options)}
 catch(error){
  if(error.code==='csrf'){
   const session=await send('api/session');
   if(session.user){setCsrfToken(session.csrf);return send(path,options)}
   onLost();
  }else if(error.code==='unauthenticated')onLost();
  throw error;
 }
}
