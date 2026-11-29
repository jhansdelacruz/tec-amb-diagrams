/* Pagina de configuracion de la aplicacion abierta (no es global de Folium): tema de los
   documentos y "Resaltar texto en Consolas". Todo va a actual/configuracion.json. */
(function (F) {
  "use strict";

  const el = F.el;
  const $ = (id) => document.getElementById(id);
  const C = F.Configuracion = { abierta: false };

  async function cambiar(cambio) {
    try {
      await F.api("/api/configuracion", cambio);
      F.avisar("Configuración guardada. Los tres documentos quedan con cambios.");
      await F.recargarEstado();
    } catch (e) { F.avisar(e.message); }
    await pintar();
  }

  async function pintar() {
    const cfg = await F.api("/api/configuracion");
    const cont = $("config-contenido");
    cont.textContent = "";

    cont.appendChild(el("h2", { texto: "Tema de los documentos" }));
    cont.appendChild(el("p", { class: "ayuda", texto: "El tema solo cambia los colores de los documentos (títulos, encabezado de tabla, bordes, portada); no cambia las fuentes, la estructura ni la paginación, y no afecta a Folium. Vale para los tres documentos de esta aplicación." }));
    const temas = el("div", { class: "temas", role: "radiogroup", "aria-label": "Tema de los documentos" });
    cfg.temas.forEach((t) => {
      const radio = el("input", { type: "radio", name: "tema", value: t.id });
      radio.checked = cfg.tema === t.id;
      radio.addEventListener("change", () => cambiar({ tema: t.id }));
      const vista = el("iframe", { src: "/tema/" + t.id, title: "Vista previa del tema " + t.nombre, tabindex: "-1" });
      temas.appendChild(el("label", { class: "tema" + (radio.checked ? " elegido" : "") }, [
        vista, el("span", { class: "nombre" }, [radio, " " + t.nombre + (t.id === "arandano" ? " (por defecto)" : "")])]));
    });
    cont.appendChild(temas);

    cont.appendChild(el("h2", { texto: "Texto en Consolas" }));
    const c = el("input", { type: "checkbox" });
    c.checked = !!cfg.resaltar_consolas;
    c.addEventListener("change", () => cambiar({ resaltar_consolas: c.checked }));
    cont.appendChild(el("label", { class: "casilla" }, [c, " Resaltar texto en Consolas"]));
    cont.appendChild(el("p", { class: "ayuda", texto: "Pone en color #467886 el texto en Consolas (celdas de tipo identificador y lo escrito entre acentos graves); solo cambia el color de la letra. Un enlace conserva su color y su subrayado." }));
    cont.appendChild(el("p", { class: "ayuda", texto: "Cambiar la configuración cuenta como cambio en los tres documentos: en el siguiente «Guardar versión» los tres salen con versión nueva, y cada versión conserva cómo se veía." }));
  }

  C.abrir = async function () {
    await F.Editor.guardarYa();
    C.abierta = true;
    F.mostrar();
    await pintar();
  };

  C.cerrar = async function () {
    if (!C.abierta) return;
    C.abierta = false;
    F.mostrar();
    const m = F.Editor.modelo();
    if (m) await F.Hoja.render(m);          // la hoja toma el tema nuevo
  };

  $("config-volver").addEventListener("click", () => C.cerrar());
})(window.Folium = window.Folium || {});
