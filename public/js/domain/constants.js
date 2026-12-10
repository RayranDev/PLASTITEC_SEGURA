/* Fixed catalogs: categories, palettes, campaign modes, seasons. */
export const CATS=['Actualidad','Campaña','Alerta','Guía','Consejo','Alerta de seguridad','Nuestro SGSI','Comunicado TI'];
export const PAL={clinic:'Azul clínico',plant:'Verde de planta',amber:'Grafito y ámbar'};
export const CAMPAIGNS=[
{k:'normal',label:'Operación normal',desc:'Noticias y alertas al frente; Poli acompaña como embajador. Es la portada de siempre.'},
{k:'teaser',label:'Expectativa (teaser)',desc:'Solo la silueta de Poli y «Algo nuevo está llegando a Plastitec». No muestra su imagen ni su historia. Lo demás sigue funcionando.'},
{k:'lanzamiento',label:'Lanzamiento',desc:'Poli protagoniza la portada: «¡Hola! Soy Poli», su historia y su lema.'},
{k:'posicionamiento',label:'Posicionamiento',desc:'Poli sigue visible con su consejo arriba y las noticias ganan protagonismo.'}];
export const SEASONS=[
{k:'normal',label:'Normal',when:'El resto del año',art:null,icon:'transparente'},
{k:'halloween',label:'Halloween',when:'Del 20 al 31 de octubre',art:'halloween',icon:'icono-halloween'},
{k:'amor',label:'Amor y amistad',when:'Todo septiembre',art:'amor-amistad',icon:'icono-amor-amistad'},
{k:'independencia',label:'Independencia',when:'Del 15 de julio al 10 de agosto',art:'independencia',icon:'icono-independencia'},
{k:'velitas',label:'Velitas',when:'Del 1 al 8 de diciembre',art:'velitas',icon:'icono-velitas'},
{k:'navidad',label:'Navidad',when:'Del 9 de diciembre al 6 de enero',art:'navidad',icon:'icono-navidad'}];
export function seasonAuto(d=new Date()){const m=d.getMonth()+1,x=d.getDate();
 if(m===9)return 'amor';
 if((m===7&&x>=15)||(m===8&&x<=10))return 'independencia';
 if(m===10&&x>=20)return 'halloween';
 if(m===12&&x<=8)return 'velitas';
 if((m===12&&x>=9)||(m===1&&x<=6))return 'navidad';
 return 'normal'}
export const GREET='¿Quieres saber más de mí? Haz clic aquí';
export const SEV={info:'Informativa',media:'Atención',alta:'Prioritaria'};
export const STAGES=[['why','Por qué importa'],['cases','Decide con Poli'],['ideas','Ideas para llevar'],['review','Repaso'],['commit','Mi compromiso']];
