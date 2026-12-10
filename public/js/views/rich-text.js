/* Turns the plain text editors write into structured HTML. Every piece of text is escaped. */
import{esc}from'../lib/util.js';

const BULLET=/^[·•*–-]\s+/,STEP=/^(\d{1,2})[.)]\s+/,SAMPLE=/^(«|Asunto:)/,AVOID=/^En lugar de:\s*/i,PREFER=/^Prueba con:\s*/i,LABEL=/^([^·.:«»]{3,28}?)\s+·\s+(.+)$/;

const kindOf=l=>BULLET.test(l)?'ul':STEP.test(l)?'ol':SAMPLE.test(l)?'sample':AVOID.test(l)?'avoid':PREFER.test(l)?'prefer':LABEL.test(l)?'label':'p';
/* A next line starting in lowercase means a wrapped sentence, not a title. */
const isHeading=(l,next)=>l.length<=60&&!/[.:;,»]$/.test(l)&&kindOf(l)==='p'&&!/^\p{Ll}/u.test(next);

/* A short opening sentence in a step ("Detente. No escribas…") is shown in bold. */
const step=t=>{const m=t.match(/^([^.:]{3,40}\.)\s+([\p{Lu}¿¡«].*)$/u);return m?`<b>${esc(m[1])}</b> ${esc(m[2])}`:esc(t)};

const compare=(kind,title,text)=>`<div class="rt-${kind}"><b>${title}</b><p>${esc(text)}</p></div>`;

const RENDER={
 ul:ls=>`<ul>${ls.map(l=>`<li>${esc(l.replace(BULLET,''))}</li>`).join('')}</ul>`,
 ol:ls=>`<ol start="${+ls[0].match(STEP)[1]}">${ls.map(l=>`<li>${step(l.replace(STEP,''))}</li>`).join('')}</ol>`,
 sample:ls=>`<figure class="rt-sample">${ls.map(l=>l.startsWith('Asunto:')?`<b>${esc(l)}</b>`:`<p>${esc(l)}</p>`).join('')}</figure>`,
 avoid:ls=>ls.map(l=>compare('avoid','En lugar de',l.replace(AVOID,''))).join(''),
 prefer:ls=>ls.map(l=>compare('prefer','Prueba con',l.replace(PREFER,''))).join(''),
 label:(ls,action)=>ls.map(l=>{const[,label,text]=l.match(LABEL);return action&&label==='Qué hacer'?action(esc(text)):`<p class="rt-note"><b>${esc(label)}</b> <span>${esc(text)}</span></p>`}).join(''),
 p:ls=>ls.map(l=>`<p>${esc(l)}</p>`).join(''),
};

function block(lines,action){
 let html='';
 if(lines.length>1&&isHeading(lines[0],lines[1])){html=`<h2>${esc(lines[0])}</h2>`;lines=lines.slice(1)}
 const groups=[];
 for(const l of lines){const k=kindOf(l),last=groups.at(-1);if(last&&last.k===k)last.ls.push(l);else groups.push({k,ls:[l]})}
 return html+groups.map(g=>RENDER[g.k](g.ls,action)).join('');
}

/* action(escapedText) draws the closing "Qué hacer" line; without it that line is a plain note. */
export function richText(text,action){
 return String(text??'').replace(/\r\n?/g,'\n').split(/\n\s*\n/).map(b=>b.split('\n').map(l=>l.trim()).filter(Boolean)).filter(b=>b.length).map(b=>block(b,action)).join('');
}
