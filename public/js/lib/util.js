/* DOM, escaping and small generic helpers. */
export const $=s=>document.querySelector(s);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'})}catch{return d}};
export const today=()=>new Date().toISOString().slice(0,10);
export const clone=o=>JSON.parse(JSON.stringify(o));
export const getPath=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
export const setPath=(o,p,v)=>{const ks=p.split('.'),l=ks.pop();ks.reduce((a,k)=>a[k],o)[l]=v};
export const fx=s=>String(s??'').trim();
export const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export const mailOk=s=>/^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(s);
export const clipS=(s,n)=>{s=String(s||'');return s.length<=n?s:s.slice(0,n-1).replace(/\s+\S*$/,'')+'…'};
export const hid=s=>{let h=0;for(const c of String(s)){h=(h*31+c.charCodeAt(0))|0}return (h>>>0).toString(36)};
