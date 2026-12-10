/* Incident reporting page. */
import{esc,mailOk}from'../lib/util.js';
import{S}from'../state/content.js';
import{poliSay,guideLink}from'./components.js';

export function reportHtml(d){
 const email=mailOk(d.email||'')?d.email:'',url=/^https?:\/\/[^\s]+$/.test(d.url||'')?d.url:'';
 const caitBtn=url?`<a class="primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir CAIT ↗</a>`:'';
 const mailBtn=email?`<a class="primary" href="mailto:${esc(email)}?subject=${encodeURIComponent('Reporte de situación sospechosa')}">Escribir a ${esc(email)}</a>`:'';
 return `<article class="paper"><span class="tag" style="color:var(--mid)">Reportar un incidente</span><h1>¿Viste algo que no te parece seguro? Cuéntanos</h1><p class="meta">Reportar a tiempo puede evitar un incidente mayor y es una forma de ayudar a todos. El camino principal es el correo. Si no tienes correo corporativo, puedes reportar desde el portal de aplicaciones.</p>
 <div class="areabox" style="max-width:none;margin-top:18px">
  <div class="scene"><b>Opción 1 · Escribir un correo</b><p>Envía un correo a ${email?`<b>${esc(email)}</b>`:'la cuenta de soporte de TI'}. Indica en el asunto que es una situación sospechosa y cuenta lo que viste. TI lo registra como un caso en CAIT.</p>${mailBtn}</div>
  <div class="scene"><b>Opción 2 · Si no tienes correo: entrar a CAIT</b><p>Ingresa al portal de aplicaciones de Plastitec, abre CAIT con tu usuario y crea un caso nuevo. También puedes abrirla directo desde aquí si estás en la red de la empresa.</p>${caitBtn}</div>
 </div>
 <h2 style="font-size:24px;letter-spacing:-.03em;margin-top:28px">Qué contar en tu reporte</h2>
 <ul class="rules3"><li>Qué viste o qué pasó, con tus palabras.</li><li>Cuándo ocurrió y en qué equipo o aplicación.</li><li>Si hiciste clic, abriste un archivo o escribiste una contraseña. Cuéntalo con confianza: es justo lo que más ayuda a TI.</li><li>Nunca escribas tu contraseña en el reporte.</li></ul>
 ${guideLink(32,'Ver buenas prácticas y un ejemplo de reporte ›')}
 ${poliSay('Un consejo de Poli','Si el mensaje llegó a tu correo, no lo reenvíes a tus compañeros. Cuéntaselo a TI por cualquiera de las dos opciones y deja que el equipo lo revise.','ok')}
 ${poliSay('Si ya hiciste clic o diste una contraseña','Repórtalo de inmediato, no esperes a estar seguro. Cuanto antes se sepa, más fácil es proteger tu cuenta y la información de todos.','no')}
 <div class="actions"><a class="primary" href="#aprende">Seguir aprendiendo con Poli</a></div></article>`}
export function vReport(){return reportHtml(S.report)}
