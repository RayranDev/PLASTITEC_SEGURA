/* Learning routes and areas: blank records and publication checks. */
import{fx}from'../lib/util.js';
import{nid}from'../state/content.js';

export const blankQ=kind=>({id:nid(),kind:kind==='prueba'?'prueba':'taller',title:'',scene:'',prompt:'',options:[['',''],['','']],right:0});
export const blankRoute=()=>({id:null,k:'',intro:'',why:'',lesson:[''],impacts:[''],commits:[''],guide:null,img:'',pub:false,qs:[]});
export const blankArea=()=>({id:null,k:'',what:'',risk:'',habit:'',guide:null,img:'',pub:false});
export function routeChecks(d){
 const L=a=>(a||[]).filter(x=>fx(x)),c=[],add=(ok,t)=>c.push({ok,t});
 add(!!fx(d.k),'Tiene un nombre');
 add(!!fx(d.intro),'Tiene una introducción corta');
 add(!!fx(d.why)&&L(d.impacts).length>0,'Explica por qué importa y qué está en juego');
 add(L(d.lesson).length>0,'Tiene al menos una idea para llevar');
 add(d.qs.some(q=>q.kind==='prueba'),'Tiene al menos una pregunta de tipo «prueba» (sirve para abrir el compromiso)');
 add(d.qs.length>=3,`Tiene al menos 3 preguntas (ahora hay ${d.qs.length})`);
 let badQ=0;
 d.qs.forEach((q,i)=>{const opts=q.options.filter(o=>fx(o[0])),pr=[];
  if(!fx(q.title)||!fx(q.scene)||!fx(q.prompt))pr.push('completa título, situación y pregunta');
  if(opts.length<2)pr.push('escribe al menos 2 respuestas');
  else{if(!(q.options[q.right]&&fx(q.options[q.right][0])))pr.push('marca la respuesta correcta');if(opts.some(o=>!fx(o[1])))pr.push('falta la explicación de Poli en alguna respuesta')}
  if(pr.length){badQ++;add(false,`Pregunta ${i+1}: ${pr.join('; ')}`)}});
 if(d.qs.length&&!badQ)add(true,'Todas las preguntas tienen respuestas, respuesta correcta y explicación de Poli');
 add(L(d.commits).length>0,'Tiene al menos un compromiso');
 return c}
export const routeOk=d=>routeChecks(d).every(x=>x.ok);
export function cleanRoute(d){
 const L=a=>(a||[]).map(fx).filter(Boolean);
 return{...d,k:fx(d.k),intro:fx(d.intro),why:fx(d.why),lesson:L(d.lesson),impacts:L(d.impacts),commits:L(d.commits),
  qs:d.qs.map(q=>{const keep=q.options.map((o,i)=>({o:[fx(o[0]),fx(o[1])],i})).filter(x=>x.o[0]);
   return{id:q.id,kind:q.kind==='prueba'?'prueba':'taller',title:fx(q.title),scene:fx(q.scene),prompt:fx(q.prompt),options:keep.map(x=>x.o),right:keep.findIndex(x=>x.i===q.right)}})}}
