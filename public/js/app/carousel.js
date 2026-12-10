/* Carousel controls. */
import{$}from'../lib/util.js';
import{ui}from'../state/ui.js';

const slides=()=>[...document.querySelectorAll('#car .slide')];
export function show(i){const s=slides();if(!s.length)return;ui.slideI=(i+s.length)%s.length;s.forEach((el,k)=>{const on=k===ui.slideI;el.classList.toggle('on',on);el.toggleAttribute('inert',!on);el.setAttribute('aria-hidden',String(!on))});document.querySelectorAll('#car .dots button').forEach((d,k)=>on(d,k===ui.slideI))}
const on=(d,v)=>v?d.setAttribute('aria-current','true'):d.removeAttribute('aria-current');
export function startAuto(){stopAuto();const car=$('#car');if(!car||!ui.auto||matchMedia('(prefers-reduced-motion:reduce)').matches)return;car.setAttribute('aria-live','off');ui.timer=setInterval(()=>{if(!car.matches(':hover,:focus-within'))show(ui.slideI+1)},6500)}
export function stopAuto(){clearInterval(ui.timer);ui.timer=null}
