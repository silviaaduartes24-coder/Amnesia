/* Amnesia — navegación, partículas, número "01" y reproductor */
(() => {
  "use strict";

  const COLOR_PARTICULA = "#515151";

  // Intensidad de la onda del audio del registro 01 (120 tramos, calculada del video)
  const ONDA = [0,0,0,0,0,.21,.25,.25,.21,.27,.28,.35,.37,.33,.37,.33,.34,.42,1,.6,.35,.34,.35,.38,.37,.37,.39,.35,.35,.45,.47,.47,.44,.4,.41,.45,.92,.68,.44,.44,.43,.38,.39,.34,.45,.39,.37,.39,.38,.56,.46,.43,.57,.4,.45,.36,.38,.43,.36,.33,.41,.38,.63,.5,.43,.48,.48,.36,.33,.4,.48,.43,.35,.33,.45,.4,.45,.39,.4,.46,.46,.42,.36,.39,.38,.36,.33,.36,.3,.31,.29,.32,.3,.26,.27,.31,.27,.32,.31,.26,.29,.24,.31,.4,.34,.3,.32,.31,.33,.34,.29,.35,.56,.53,.46,.52,.47,.66,.74,.48];

  const $ = (selector) => document.querySelector(selector);
  const main = $("main");
  const video = $("#video");
  const botonPlay = $("#play");
  const tiempo = $("#tiempo");

  const azar = (min, max) => min + Math.random() * (max - min);

  function ajustarLienzo(lienzo) {
    const escala = window.devicePixelRatio || 1;
    const ancho = lienzo.clientWidth;
    const alto = lienzo.clientHeight;
    lienzo.width = Math.round(ancho * escala);
    lienzo.height = Math.round(alto * escala);
    const ctx = lienzo.getContext("2d");
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    return { ctx, ancho, alto };
  }

  /* ---------- Navegación ---------- */

  const RUTAS = { home: "#home", ficha: "#01", visual: "#01-visual" };
  let pantalla = "home";

  const pantallaDeRuta = () =>
    Object.keys(RUTAS).find((nombre) => RUTAS[nombre] === location.hash) || "home";

  function mostrar(nombre) {
    pantalla = nombre;
    document.body.dataset.screen = nombre;
    for (const clave of Object.keys(RUTAS)) {
      $("#pantalla-" + clave).hidden = clave !== nombre;
    }

    const registro = $(".registro");
    if (nombre === "home") registro.removeAttribute("aria-current");
    else registro.setAttribute("aria-current", "page");

    particulas.length = 0;
    cursor.dentro = false;

    video.pause();
    if (nombre === "visual") {
      video.currentTime = 0;
      dibujarReproductor();
    }
    if (nombre === "ficha") prepararNumero();
  }

  document.addEventListener("click", (evento) => {
    const control = evento.target.closest("[data-go]");
    if (!control) return;
    evento.preventDefault();
    const destino = control.dataset.go;
    if (location.hash !== RUTAS[destino]) history.pushState(null, "", RUTAS[destino]);
    mostrar(destino);
    // Se llama dentro del clic para que el navegador permita el sonido
    if (destino === "visual") video.play().catch(() => {});
  });

  window.addEventListener("popstate", () => mostrar(pantallaDeRuta()));

  /* ---------- Partículas que salen del cursor ---------- */

  const lienzo = $("#particulas");
  const particulas = [];
  const cursor = { x: 0, y: 0, dentro: false, permanencia: 0 };
  const ancla = { x: 0, y: 0 };
  let area;

  const MAXIMO = 6000;
  const RADIO_PERMANENCIA = 30; // px que puede moverse sin perder intensidad

  main.addEventListener("pointermove", (evento) => {
    const caja = main.getBoundingClientRect();
    cursor.x = evento.clientX - caja.left;
    cursor.y = evento.clientY - caja.top;
    if (!cursor.dentro || Math.hypot(cursor.x - ancla.x, cursor.y - ancla.y) > RADIO_PERMANENCIA) {
      ancla.x = cursor.x;
      ancla.y = cursor.y;
      cursor.permanencia = 0;
    }
    cursor.dentro = true;
  });

  main.addEventListener("pointerleave", () => { cursor.dentro = false; });

  function emitir(segundos) {
    cursor.permanencia += segundos;
    // De 0 a 1 en cuatro segundos de permanencia
    const intensidad = Math.min(cursor.permanencia / 4, 1);
    const cantidad = Math.round((60 + 640 * intensidad) * segundos);

    for (let i = 0; i < cantidad && particulas.length < MAXIMO; i++) {
      const angulo = azar(0, Math.PI * 2);
      const velocidad = azar(8, 45 + 45 * intensidad);
      particulas.push({
        x: cursor.x + azar(-4, 4),
        y: cursor.y + azar(-4, 4),
        vx: Math.cos(angulo) * velocidad,
        vy: Math.sin(angulo) * velocidad,
        radio: azar(0.7, 2.2),
        edad: 0,
        vida: azar(1.6, 3.4),
      });
    }
  }

  // Partículas sueltas que flotan en el fondo, sin depender del cursor
  let sueltas = [];

  function crearSueltas() {
    const cantidad = Math.round((area.ancho * area.alto) / 4500);
    sueltas = Array.from({ length: cantidad }, () => ({
      x: azar(0, area.ancho),
      y: azar(0, area.alto),
      vx: azar(-6, 6),
      vy: azar(-6, 6),
      radio: azar(0.6, 1.8),
      opacidad: azar(0.35, 0.9),
    }));
  }

  function animarSueltas(segundos) {
    const { ctx, ancho, alto } = area;
    for (const p of sueltas) {
      // Al salir por un borde vuelven a entrar por el opuesto
      p.x = (p.x + p.vx * segundos + ancho) % ancho;
      p.y = (p.y + p.vy * segundos + alto) % alto;
      ctx.globalAlpha = p.opacidad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radio, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function animarParticulas(segundos) {
    if (cursor.dentro) emitir(segundos);
    const { ctx, ancho, alto } = area;
    ctx.clearRect(0, 0, ancho, alto);
    ctx.fillStyle = COLOR_PARTICULA;
    animarSueltas(segundos);

    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      p.edad += segundos;
      if (p.edad >= p.vida) {
        particulas[i] = particulas[particulas.length - 1];
        particulas.pop();
        continue;
      }
      p.x += p.vx * segundos;
      p.y += p.vy * segundos;
      ctx.globalAlpha = Math.min(1, (1 - p.edad / p.vida) * 1.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radio, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Número "01" que se dispersa ---------- */

  const numero = $("#numero");
  const lienzoNumero = $("#numero-canvas");
  let areaNumero;
  let puntos = [];
  let imagenNumero;
  let dispersion = 0;
  let encima = false;

  numero.addEventListener("pointerenter", () => { encima = true; });
  numero.addEventListener("pointerleave", () => { encima = false; });
  numero.addEventListener("focus", () => { encima = numero.matches(":focus-visible"); });
  numero.addEventListener("blur", () => { encima = false; });
  numero.addEventListener("click", () => { encima = false; });

  async function prepararNumero() {
    await document.fonts.load('100px "Coral Pixels"', "01");
    if (pantalla !== "ficha") return;

    dispersion = 0;
    areaNumero = ajustarLienzo(lienzoNumero);
    const { ancho, alto } = areaNumero;

    // Se dibuja en un lienzo auxiliar a escala 1 para poder leer sus píxeles
    const auxiliar = document.createElement("canvas");
    auxiliar.width = Math.round(ancho);
    auxiliar.height = Math.round(alto);
    const ctx = auxiliar.getContext("2d", { willReadFrequently: true });

    ctx.font = '100px "Coral Pixels"';
    const medida = ctx.measureText("01");
    const anchoTexto = medida.actualBoundingBoxLeft + medida.actualBoundingBoxRight;
    const altoTexto = medida.actualBoundingBoxAscent + medida.actualBoundingBoxDescent;
    // El botón ocupa la mitad central del lienzo
    const factor = Math.min((ancho / 2) / anchoTexto, (alto / 2) / altoTexto);
    ctx.font = `${100 * factor}px "Coral Pixels"`;
    ctx.fillStyle = "#f2f2f2";
    ctx.fillText(
      "01",
      ancho / 4 + medida.actualBoundingBoxLeft * factor + (ancho / 2 - anchoTexto * factor),
      alto * 0.75 - medida.actualBoundingBoxDescent * factor
    );

    // Coral Pixels es una fuente a color: se pasa a escala de grises como en el prototipo
    const imagen = ctx.getImageData(0, 0, auxiliar.width, auxiliar.height);
    const datos = imagen.data;
    for (let i = 0; i < datos.length; i += 4) {
      const luz = 0.299 * datos[i] + 0.587 * datos[i + 1] + 0.114 * datos[i + 2];
      datos[i] = datos[i + 1] = datos[i + 2] = Math.round(80 + luz * 0.68);
    }
    ctx.putImageData(imagen, 0, 0);
    imagenNumero = auxiliar;

    puntos = [];
    const paso = 4;
    for (let y = 0; y < auxiliar.height; y += paso) {
      for (let x = 0; x < auxiliar.width; x += paso) {
        const i = (y * auxiliar.width + x) * 4;
        if (datos[i + 3] < 120) continue;
        const angulo = azar(0, Math.PI * 2);
        const distancia = azar(10, ancho * 0.16);
        puntos.push({
          x, y,
          dx: Math.cos(angulo) * distancia,
          dy: Math.sin(angulo) * distancia,
          radio: azar(0.8, 2.2),
          fase: azar(0, Math.PI * 2),
          color: `rgb(${datos[i]},${datos[i]},${datos[i]})`,
        });
      }
    }
  }

  function animarNumero(segundos, ahora) {
    if (!imagenNumero) return;
    dispersion += ((encima ? 1 : 0) - dispersion) * Math.min(1, segundos * 6);
    if (!encima && dispersion < 0.01) dispersion = 0;

    const { ctx, ancho, alto } = areaNumero;
    ctx.clearRect(0, 0, ancho, alto);

    if (dispersion === 0) {
      ctx.drawImage(imagenNumero, 0, 0, ancho, alto);
      return;
    }
    for (const p of puntos) {
      const vaiven = Math.sin(ahora / 500 + p.fase) * 4 * dispersion;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + p.dx * dispersion + vaiven, p.y + p.dy * dispersion + vaiven, p.radio, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------- Reproductor ---------- */

  const lienzoOnda = $("#onda");

  function dibujarReproductor() {
    if (pantalla !== "visual") return;
    const duracion = video.duration || 48.13;
    const avance = video.ended ? 1 : video.currentTime / duracion;
    const restante = video.ended ? 0 : Math.max(0, Math.floor(duracion - video.currentTime));
    tiempo.textContent =
      String(Math.floor(restante / 60)).padStart(2, "0") + ":" + String(restante % 60).padStart(2, "0");

    const { ctx, ancho, alto } = ajustarLienzo(lienzoOnda);
    const paso = ancho / ONDA.length;
    ONDA.forEach((valor, i) => {
      const altura = Math.max(2, valor * alto);
      ctx.fillStyle = i / ONDA.length < avance ? "#000000" : "#b6b09f";
      ctx.fillRect(i * paso, (alto - altura) / 2, Math.max(1, paso * 0.6), altura);
    });
  }

  function alternar() {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function actualizarBoton() {
    const sonando = !video.paused && !video.ended;
    botonPlay.classList.toggle("sonando", sonando);
    botonPlay.setAttribute("aria-label", sonando ? "Pausar" : "Reproducir");
  }

  botonPlay.addEventListener("click", alternar);
  for (const nombre of ["play", "pause", "ended"]) {
    video.addEventListener(nombre, () => { actualizarBoton(); dibujarReproductor(); });
  }
  for (const nombre of ["loadedmetadata", "seeked"]) {
    video.addEventListener(nombre, dibujarReproductor);
  }

  /* ---------- Franja en movimiento ---------- */

  const cinta = $("#cinta");
  const textoFranja = cinta.firstElementChild;

  function prepararCinta() {
    cinta.replaceChildren(textoFranja);
    // Cada mitad debe cubrir al menos el ancho de la ventana
    const copias = Math.max(1, Math.ceil(window.innerWidth / textoFranja.offsetWidth));
    for (let i = 1; i < copias * 2; i++) cinta.append(textoFranja.cloneNode(true));
    // Velocidad constante: unos 60 px por segundo
    cinta.style.animationDuration = (textoFranja.offsetWidth * copias) / 60 + "s";
  }

  /* ---------- Inicio ---------- */

  let anterior = performance.now();

  function cuadro(ahora) {
    const segundos = Math.min((ahora - anterior) / 1000, 0.05);
    anterior = ahora;
    if (pantalla === "visual") {
      if (!video.paused) dibujarReproductor();
    } else {
      animarParticulas(segundos);
      if (pantalla === "ficha") animarNumero(segundos, ahora);
    }
    requestAnimationFrame(cuadro);
  }

  window.addEventListener("resize", () => {
    area = ajustarLienzo(lienzo);
    crearSueltas();
    prepararCinta();
    if (pantalla === "ficha") prepararNumero();
    dibujarReproductor();
  });

  area = ajustarLienzo(lienzo);
  crearSueltas();
  document.fonts.ready.then(prepararCinta);
  mostrar(pantallaDeRuta());
  requestAnimationFrame(cuadro);
})();
