/* Mascot page. */
import{iconSrc}from'../domain/selectors.js';
import{figHtml,rimg}from'./components.js';

export function vPoli(){
 return `<section class="poli-hero"><span class="logo"><img src="${iconSrc()}" alt="Poli, el armadillo de Plastitec Segura"></span><div><span class="tag" style="color:var(--light)">Conoce a tu guía</span><h1>Hola, soy Poli</h1><p>Soy el armadillo que te acompaña en Plastitec Segura. Mi trabajo es ayudarte a cuidar la información de todos, de forma clara y sin tecnicismos.</p><span class="motto">Piensa · Verifica · Reporta</span></div></section>
 <section class="block"><div class="head"><h2>Ficha de Poli</h2></div><div class="facts"><div class="fact"><span>Nombre</span><b>Poli</b><p class="meta">Me llamo así por «polímero», el material con el que se trabaja aquí.</p></div><div class="fact"><span>Especie</span><b>Armadillo</b><p class="meta">Mi caparazón es de placas que encajan.</p></div><div class="fact"><span>Oficio</span><b>Guía de ciberseguridad</b><p class="meta">Te acompaño en las rutas y los repasos.</p></div><div class="fact"><span>Superpoder</span><b>Hacer que todo encaje</b><p class="meta">Cada persona es una pieza de la protección y yo ayudo a que encajen.</p></div></div></section>
 <section class="block"><div class="head"><h2>Mi historia comienza en Plastitec</h2></div><div class="storygrid"><div class="story">
<p><b>¡Hola! Soy Poli.</b></p>
<p>Nací en un lugar donde el trabajo de muchas personas se transforma en productos que ayudan a cuidar vidas.</p>
<p>Mi nombre viene de la palabra <b>polímero</b>, porque, al igual que muchos de los productos que fabricamos en Plastitec, mi historia comienza con el polipropileno.</p>
<p>Desde la transformación de la materia prima hasta el ensamblaje y la identificación de nuestras bolsas, cada etapa requiere atención, responsabilidad, coordinación y trabajo en equipo.</p>
<p>Y eso me enseñó algo muy importante: <b>proteger lo que construimos es responsabilidad de todos.</b></p>
<p>Mi caparazón está formado por pequeñas placas que trabajan juntas para protegerme. En Plastitec sucede algo parecido: cada persona representa una parte fundamental de nuestra protección.</p>
<p>Cuando revisas un correo antes de hacer clic, proteges tu contraseña, verificas una solicitud o reportas algo sospechoso, estás fortaleciendo nuestro gran caparazón.</p>
<p>Porque detrás de cada equipo, cada sistema y cada dato hay personas, procesos y un propósito que debemos cuidar.</p>
<p>Por eso soy tu compañero de ciberseguridad.</p>
<p>Mi propósito es acompañarte, orientarte y ayudarte a tomar decisiones seguras en tu trabajo.</p>
<p>No necesitas ser un experto en tecnología para proteger nuestra empresa. Las pequeñas acciones también hacen grandes diferencias.</p>
<p>Y recuerda mis tres reglas:</p>
<ul class="rules3"><li>Piensa antes de actuar.</li><li>Verifica antes de confiar.</li><li>Reporta antes de que sea tarde.</li></ul>
<p><b>¡Juntos somos el caparazón que protege a Plastitec!</b></p></div>${figHtml('origen',true,'Poli observando cómo encajan las piezas en una planta de producción')}</div></section>
 <section class="block"><div class="head"><h2>Mis tres reglas</h2></div><div class="rules"><div class="rule">${rimg('frena')}<i>01</i><b>Piensa</b><p>Antes de actuar, abrir un archivo o hacer clic en un enlace, haz una pausa, sobre todo si te piden urgencia, dinero o una contraseña. Nada legítimo se pierde por esperar cinco minutos.</p></div><div class="rule">${rimg('verifica')}<i>02</i><b>Verifica</b><p>Confirma por un canal que ya conocías: el contacto registrado, la llamada al número oficial, el responsable del área.</p></div><div class="rule">${rimg('reporta')}<i>03</i><b>Reporta</b><p>Avisa a TI aunque no estés seguro o ya hayas hecho clic. Reportar rápido ayuda a todos.</p></div></div></section>
 <section class="block"><div class="tip"><span class="logo"><img src="${iconSrc()}" alt=""></span><div><b>Un dato real sobre los armadillos</b><p>Los armadillos de verdad tienen el caparazón formado por placas óseas, y algunas especies pueden enrollarse en bola para protegerse. Ese detalle me encanta: protección hecha de piezas que encajan, igual que lo que hacemos entre todos en Plastitec.</p></div></div></section>
 <section class="block"><div class="actions"><a class="primary" href="#aprende">Aprender con Poli</a><a href="#inicio">Volver a las noticias</a></div></section>`}
