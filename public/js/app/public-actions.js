/* Click actions available to every visitor. */
import{renderPv}from'../admin/preview.js';
import{show,startAuto,stopAuto}from'./carousel.js';
import{rerender}from'./router.js';
import{$,shuf}from'../lib/util.js';
import{setProg}from'../state/progress.js';
import{ui}from'../state/ui.js';
import{curList,goNext,prep,startRun}from'../views/learn.js';

export function publicAction(a,b,v){
 if(a==='prev')return show(ui.slideI-1);if(a==='next')return show(ui.slideI+1);if(a==='go')return show(+b.dataset.i);
 if(a==='auto'){ui.auto=!ui.auto;b.textContent=ui.auto?'❚❚ Pausar':'▶ Reanudar';b.setAttribute('aria-label',ui.auto?'Pausar carrusel':'Reanudar carrusel');$('#car').setAttribute('aria-live',ui.auto?'off':'polite');ui.auto?startAuto():stopAuto();return}
 if(a==='goto-news'){document.getElementById('h-news')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});return}
 if(a==='cat'){ui.filter=v;ui.showAll=false;return rerender(true)}
 if(a==='more'){ui.showAll=true;return rerender()}
 if(a==='answer'){const retry=ui.run.phase==='cases',q=curList()[ui.run.step];if(!q||ui.run.intro)return;if(Number.isInteger(ui.run.answer)&&(!retry||ui.run.answer===q.right))return;ui.run.answer=+b.dataset.i;if(!retry&&ui.run.answer!==q.right)ui.run.missed.push({title:q.title,guide:q.guide});return rerender(true)}
 if(a==='next-phase'){goNext();rerender();window.scrollTo(0,0);return}
 if(a==='retry'){ui.run.answer=null;return rerender()}
 if(a==='advance'){ui.run.answer=null;if(ui.run.step>=curList().length-1){if(ui.run.mode==='repaso'){ui.run.phase='done';ui.run.step=0}else if(ui.run.phase==='review'&&ui.run.missed.length){ui.run.phase='reviewResult';ui.run.step=0}else goNext()}else ui.run.step++;rerender();window.scrollTo(0,0);return}
 if(a==='begin-review'){ui.run.intro=false;ui.run.step=0;ui.run.answer=null;ui.run.missed=[];rerender();window.scrollTo(0,0);return}
 if(a==='retry-review'){ui.run.review=shuf(ui.run.review).map(prep);ui.run.missed=[];ui.run.step=0;ui.run.answer=null;ui.run.phase='review';ui.run.intro=false;rerender();window.scrollTo(0,0);return}
 if(a==='review-ideas'){ui.run.phase='ideas';ui.run.step=0;ui.run.answer=null;ui.run.missed=[];rerender();window.scrollTo(0,0);return}
 if(a==='commit'){if(ui.run.phase!=='commit')return;const i=+b.dataset.i;ui.run.chosen=ui.run.chosen.includes(i)?ui.run.chosen.filter(x=>x!==i):[...ui.run.chosen,i].sort();return rerender(true)}
 if(a==='finish'){if(ui.run.phase!=='commit'||ui.run.missed.length||!ui.run.chosen.length)return;setProg(ui.run.ti,ui.run.chosen.map(i=>ui.run.topic.commits[i]));ui.run.phase='done';rerender();window.scrollTo(0,0);return}
 if(a==='print'){window.print();return}
 if(a==='again'){startRun('repaso');return rerender()}
 if(a==='pv-tab'){ui.pvTab=v;renderPv();document.querySelector('#pv [data-act=pv-tab][aria-pressed=true]')?.focus();return}
 if(a==='pv-q'){ui.pvQ=+b.dataset.i;ui.pvAnswer=null;renderPv();document.querySelector('#pv [data-act=pv-q][aria-pressed=true]')?.focus();return}
 if(a==='pv-answer'){ui.pvAnswer=+b.dataset.i;renderPv();document.querySelector('#pv [data-act=pv-answer][aria-pressed=true]')?.focus();return}
 if(a==='area'){ui.areaSel=+b.dataset.i;return rerender(true)}
}
