/* Floating mascot bubble and welcome card. */
import{GREET}from'../domain/constants.js';
import{campaign}from'../domain/selectors.js';
import{$,fx}from'../lib/util.js';
import{S}from'../state/content.js';

const PB={tip:false,i:0,paused:false,gone:false,t:null};
const RMQ=matchMedia('(prefers-reduced-motion:reduce)');
const pbGone=()=>{if(PB.gone)return true;try{return sessionStorage.getItem('ps-poli-x')==='1'}catch{return false}};
function pbText(text,tip){const m=$('#pbMsg');$('#pbText').textContent=text;$('#pbWho').textContent=tip?'Consejo de Poli':'Poli';m.classList.remove('swap');void m.offsetWidth;m.classList.add('swap')}
const pwSeen=()=>{try{return localStorage.getItem('ps-poli-bienvenida')==='1'}catch{return true}};
function pwClose(){try{localStorage.setItem('ps-poli-bienvenida','1')}catch{}$('#pw').hidden=true;pbSync(curName)}
let curName='';
export function pbSync(name){curName=name;const tzb=campaign()==='teaser',wel=!tzb&&S.poli.bubble!==false&&!pwSeen()&&name!=='poli'&&name!=='admin'&&name!=='reportar';$('#pw').hidden=!wel;if(name==='poli'&&!pwSeen())try{localStorage.setItem('ps-poli-bienvenida','1')}catch{}$('#pb').hidden=tzb||wel||!(S.poli.bubble!==false&&!pbGone()&&name!=='poli'&&name!=='admin'&&name!=='reportar');if($('#pb').hidden)PB.paused=false;if(!PB.tip)$('#pbText').textContent=fx(S.poli.greeting)||GREET}
function pbLoop(ms){clearTimeout(PB.t);PB.t=setTimeout(()=>{
 if($('#pb').hidden||PB.paused||RMQ.matches)return pbLoop(1500);
 if(!PB.tip){const tips=(S.poli.tips||[]).map(fx).filter(Boolean);if(!tips.length)return pbLoop(14000);PB.tip=true;pbText(tips[PB.i++%tips.length],true);pbLoop(7000)}
 else{PB.tip=false;pbText(fx(S.poli.greeting)||GREET,false);pbLoop(7000)}},ms)}
export function initBubble(){
$('#pwNo').addEventListener('click',()=>{pwClose();$('#app').focus({preventScroll:true})});
$('#pwGo').addEventListener('click',()=>{try{localStorage.setItem('ps-poli-bienvenida','1')}catch{}});
$('#pbX').addEventListener('click',()=>{PB.gone=true;try{sessionStorage.setItem('ps-poli-x','1')}catch{}$('#pb').hidden=true;$('#app').focus({preventScroll:true})});
['mouseenter','focusin'].forEach(ev=>$('#pb').addEventListener(ev,()=>{PB.paused=true}));
['mouseleave','focusout'].forEach(ev=>$('#pb').addEventListener(ev,()=>{PB.paused=false}));
pbLoop(6000);
}
