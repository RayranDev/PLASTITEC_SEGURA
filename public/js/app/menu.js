/* Collapsible main menu for narrow screens. */
import{$}from'../lib/util.js';

export function initMenu(){
 const top=$('header.top'),button=$('#menuBtn');
 const set=open=>{top.classList.toggle('open',open);button.setAttribute('aria-expanded',String(open))};
 button.addEventListener('click',()=>set(!top.classList.contains('open')));
 top.addEventListener('click',e=>{if(e.target.closest('a'))set(false)});
 window.addEventListener('hashchange',()=>set(false));
 top.addEventListener('keydown',e=>{if(e.key==='Escape'&&top.classList.contains('open')){set(false);button.focus()}});
}
