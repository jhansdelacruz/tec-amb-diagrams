/* Buscar y reemplazar en el documento abierto (Ctrl+F y Ctrl+H). Busca texto literal, con las
   opciones de mayusculas y de palabra completa; las flechas recorren las coincidencias y cada una
   se marca en la hoja antes de reemplazarla. Reemplazar una o todas entra en el historial. */
(function (F) {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const MAX_PRELLENADO = 80;

  const B = F.Buscador = {};
  const opciones = { mayus: false, palabra: false };
  let coincidencias = [];
  let actual = -1;
  let re = null;
  let desplazarPendiente = false;

  const modelo = () => F.Editor.modelo();
  const abierto = () => !$("buscador").hidden;

  B.disponible = function () {
    return !$("cuerpo").hidden && !!modelo() && !document.querySelector("dialog[open]");
  };

  B.abrir = function (conReemplazo) {
    $("buscador").hidden = false;
    if (conReemplazo) mostrarReemplazo(true);
    const seleccion = textoSeleccionado();
    if (seleccion) $("bus-texto").value = seleccion;
    const campo = conReemplazo && $("bus-texto").value ? $("bus-reemplazo") : $("bus-texto");
    campo.focus();
    campo.select();
    recalcular();
    if (coincidencias.length) ir(Math.max(actual, 0));
  };

  function cerrar() {
    $("buscador").hidden = true;
    F.Hoja.resaltar([], -1, null, false);
    F.Hoja.enfocar();
  }

  function textoSeleccionado() {
    try {
      const t = $("hoja").contentWindow.getSelection().toString().trim();
      return t && t.length <= MAX_PRELLENADO && !/[\r\n]/.test(t) ? t : "";
    } catch (e) { return ""; }
  }

  function mostrarReemplazo(si) {
    $("bus-fila-rep").hidden = !si;
    $("bus-modo").setAttribute("aria-expanded", String(si));
  }

  /* ---------- busqueda ---------- */
  function recalcular() {
    if (!abierto()) return;
    const m = modelo();
    const consulta = $("bus-texto").value;
    re = F.construirBusqueda(consulta, opciones);
    coincidencias = m && consulta ? m.buscarTexto(consulta, opciones) : [];
    if (!coincidencias.length) actual = -1;
    else if (actual < 0) actual = 0;
    else if (actual >= coincidencias.length) actual = coincidencias.length - 1;
    pintarEstado();
  }

  function pintarEstado() {
    const n = coincidencias.length;
    const cuenta = $("bus-cuenta");
    const hay = !!$("bus-texto").value;
    cuenta.textContent = !hay ? "" : n ? (actual + 1) + " de " + n : "Sin resultados";
    cuenta.classList.toggle("sin", hay && !n);
    ["bus-ant", "bus-sig", "bus-uno", "bus-todas"].forEach((id) => { $(id).disabled = !n; });
    const donde = $("bus-donde");
    donde.textContent = "";
    const c = coincidencias[actual];
    if (!c) return;
    donde.appendChild(document.createTextNode(c.donde + " · …" + c.antes));
    const marca = document.createElement("mark");
    marca.textContent = c.coincide;
    donde.appendChild(marca);
    donde.appendChild(document.createTextNode(c.despues + "…"));
  }

  /* Va a la coincidencia i (da la vuelta al llegar al final): la selecciona y la marca en la hoja. */
  function ir(i) {
    const n = coincidencias.length;
    if (!n) return;
    actual = ((i % n) + n) % n;
    F.Editor.seleccionar(coincidencias[actual].sel, false);
    pintarEstado();
    F.Hoja.resaltar(coincidencias, actual, re, true);
  }

  /* ---------- reemplazo ---------- */
  function reemplazarUno() {
    const c = coincidencias[actual];
    if (!c) return;
    const nuevo = $("bus-reemplazo").value;
    try { modelo().reemplazarUna(c, nuevo); } catch (e) { F.avisar(e.message); recalcular(); return; }
    desplazarPendiente = true;
    recalcular();
    const pos = c.inicio + nuevo.length;
    const siguiente = coincidencias.findIndex((x) => x.campo > c.campo || (x.campo === c.campo && x.inicio >= pos));
    ir(siguiente < 0 ? 0 : siguiente);
  }

  function reemplazarTodas() {
    if (!coincidencias.length) return;
    let n = 0;
    try { n = modelo().reemplazarTodas($("bus-texto").value, $("bus-reemplazo").value, opciones); } catch (e) { F.avisar(e.message); return; }
    recalcular();
    F.avisar(n + (n === 1 ? " reemplazo realizado" : " reemplazos realizados") + ". Se deshace de una vez con Deshacer.");
    F.Hoja.enfocar();                       // para que Ctrl+Z deshaga el documento y no el campo de texto
  }

  /* ---------- enganche con el editor ---------- */
  B.alCambiar = function () { recalcular(); };

  B.alPintar = function () {
    if (!abierto()) return;
    recalcular();
    F.Hoja.resaltar(coincidencias, actual, re, desplazarPendiente);
    desplazarPendiente = false;
  };

  /* ---------- eventos ---------- */
  function alternar(id, clave) {
    const b = $(id);
    b.addEventListener("click", () => {
      opciones[clave] = !opciones[clave];
      b.setAttribute("aria-pressed", String(opciones[clave]));
      actual = 0;
      recalcular();
      if (coincidencias.length) ir(0); else F.Hoja.resaltar([], -1, null, false);
    });
  }

  function iniciar() {
    $("bus-texto").addEventListener("input", () => {
      actual = 0;
      recalcular();
      if (coincidencias.length) ir(0); else F.Hoja.resaltar([], -1, null, false);
    });
    $("bus-texto").addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      ir(actual + (ev.shiftKey ? -1 : 1));
    });
    $("bus-reemplazo").addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      reemplazarUno();
    });
    $("buscador").addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); cerrar(); } });
    alternar("bus-mayus", "mayus");
    alternar("bus-palabra", "palabra");
    $("bus-ant").addEventListener("click", () => ir(actual - 1));
    $("bus-sig").addEventListener("click", () => ir(actual + 1));
    $("bus-cerrar").addEventListener("click", cerrar);
    $("bus-uno").addEventListener("click", reemplazarUno);
    $("bus-todas").addEventListener("click", reemplazarTodas);
    $("bus-modo").addEventListener("click", () => mostrarReemplazo($("bus-fila-rep").hidden));
  }

  iniciar();
})(window.Folium = window.Folium || {});
