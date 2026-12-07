/* Pruebas del modelo de secciones (opcional: requiere Node, solo para desarrollo).
   Uso: node pruebas/probar_modelo.js . Todos los datos son inventados. */
const assert = require("assert");
const { Modelo, slug } = require("../web/modelo.js");

function doc() {
  return { formato: 1, documento: "general", secciones: [
    { id: "a", titulo: "Alfa", bloques: [{ tipo: "parrafo", id: "b1", texto: "x" }], secciones: [
      { id: "a1", titulo: "Alfa uno", bloques: [], secciones: [{ id: "a1x", titulo: "Profunda", bloques: [], secciones: [] }] }] },
    { id: "b", titulo: "Beta", bloques: [], secciones: [] },
    { id: "c", titulo: "Gamma", bloques: [], secciones: [], anexo: true }] };
}
const ids = (lista) => lista.map((s) => s.id + (s.secciones && s.secciones.length ? "(" + ids(s.secciones) + ")" : "")).join(",");
let pruebas = 0;
function prueba(nombre, fn) { fn(); pruebas++; console.log("ok - " + nombre); }

prueba("slug sin tildes ni signos", () => {
  assert.strictEqual(slug("Descripción de la aplicación"), "descripcion-de-la-aplicacion");
  assert.strictEqual(slug("¿¿??"), "seccion");
});

prueba("agregar al final, antes, despues y dentro", () => {
  const m = new Modelo("general", doc());
  const n1 = m.agregarSeccion(null, "despues");
  assert.strictEqual(n1, "nueva-seccion");
  const n2 = m.agregarSeccion("b", "antes");
  assert.strictEqual(n2, "nueva-seccion-2");
  const n3 = m.agregarSeccion("b", "dentro", "Hija");
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x)),nueva-seccion-2,b(hija),c,nueva-seccion");
});

prueba("limite de 3 niveles", () => {
  const m = new Modelo("general", doc());
  assert.throws(() => m.agregarSeccion("a1x", "dentro"), /3 niveles/);
  assert.throws(() => m.moverSeccion("a", "b", "dentro"), /3 niveles/);   // a tiene altura 3
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x)),b,c");
});

prueba("mover: no dentro de si misma ni de sus hijas", () => {
  const m = new Modelo("general", doc());
  assert.throws(() => m.moverSeccion("a", "a", "dentro"));
  assert.throws(() => m.moverSeccion("a", "a1", "despues"), /propias subsecciones/);
  m.moverSeccion("b", "a", "antes");
  assert.strictEqual(ids(m.doc.secciones), "b,a(a1(a1x)),c");
});

prueba("mover quita el anexo si baja de nivel", () => {
  const m = new Modelo("general", doc());
  m.moverSeccion("c", "b", "dentro");
  assert.strictEqual(m.buscar("c").sec.anexo, undefined);
});

prueba("el id sigue al titulo mientras la seccion no este en una version guardada", () => {
  const m = new Modelo("general", doc());
  const id = m.agregarSeccion(null, "despues");
  assert.strictEqual(id, "nueva-seccion");
  let nuevo = m.confirmarTitulo(id, "Pendientes del equipo");
  assert.strictEqual(nuevo, "pendientes-del-equipo");
  nuevo = m.confirmarTitulo(nuevo, "Otro titulo");                // sigue sin estar guardada: cambia
  assert.strictEqual(nuevo, "otro-titulo");
  assert.ok(m.buscar("otro-titulo") && !m.buscar("pendientes-del-equipo"));
});

prueba("desde la version guardada el id queda fijo", () => {
  const m = new Modelo("general", doc());
  m.fijos = new Set(["a", "a1", "a1x", "b", "c"]);
  assert.strictEqual(m.confirmarTitulo("b", "Beta renombrada"), "b");
  assert.strictEqual(m.buscar("b").sec.titulo, "Beta renombrada");
});

prueba("al regenerar un id se actualizan los enlaces internos", () => {
  const d = doc();
  d.secciones[0].bloques[0].texto = "ver [Beta](#b) y [otra](#c)";
  const m = new Modelo("general", d);
  m.confirmarTitulo("b", "Beta Nueva");
  assert.strictEqual(m.buscar("a").sec.bloques[0].texto, "ver [Beta](#beta-nueva) y [otra](#c)");
});

prueba("un id regenerado no choca con otro ni con uno retirado", () => {
  const m = new Modelo("general", doc());
  m.fijos = new Set(["a", "a1", "a1x", "b", "c"]);
  m.quitarSeccion("c");                                   // "c" queda retirado
  const id = m.agregarSeccion(null, "despues");
  assert.strictEqual(m.confirmarTitulo(id, "C"), "c-2");
  assert.strictEqual(m.confirmarTitulo("c-2", "Alfa"), "alfa");
});

prueba("quitar: cuenta el contenido y retira los ids", () => {
  const m = new Modelo("general", doc());
  assert.deepStrictEqual(m.contenidoDe("a"), { bloques: 1, subsecciones: 2 });
  m.fijos = new Set(["a", "a1", "a1x"]);
  m.quitarSeccion("a");
  assert.strictEqual(ids(m.doc.secciones), "b,c");
  assert.deepStrictEqual(m.doc.ids_retirados.sort(), ["a", "a1", "a1x"]);
  assert.strictEqual(m.idUnico("a"), "a-2");                 // un id retirado no se reutiliza
});

prueba("duplicar con ids nuevos", () => {
  const m = new Modelo("general", doc());
  const copia = m.duplicarSeccion("a");
  assert.strictEqual(copia, "a-copia");
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x)),a-copia(a1-copia(a1x-copia)),b,c");
  assert.strictEqual(m.buscar("a-copia").sec.titulo, "Alfa (copia)");
});

prueba("cambiar de nivel", () => {
  const m = new Modelo("general", doc());
  m.cambiarNivel("b", "bajar");                      // b pasa a ser hija de a
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x),b),c");
  m.cambiarNivel("b", "subir");
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x)),b,c");
  assert.throws(() => m.cambiarNivel("a", "bajar"), /anterior/);
  assert.throws(() => m.cambiarNivel("a", "subir"), /primer nivel/);
});

prueba("deshacer y rehacer, y error que no deja rastro", () => {
  const m = new Modelo("general", doc());
  const inicial = JSON.stringify(m.doc);
  m.agregarSeccion(null, "despues");
  m.quitarSeccion("b");
  assert.ok(m.puedeDeshacer());
  m.deshacer(); m.deshacer();
  assert.strictEqual(JSON.stringify(m.doc), inicial);
  assert.ok(m.puedeRehacer());
  m.rehacer();
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x)),b,c,nueva-seccion");
  assert.throws(() => m.agregarSeccion("a1x", "dentro"));
  assert.strictEqual(ids(m.doc.secciones), "a(a1(a1x)),b,c,nueva-seccion");
  assert.strictEqual(m.antes.length, 1);             // el error no agrego historial
  m.agregarSeccion(null, "despues");
  assert.strictEqual(m.puedeRehacer(), false);       // un cambio nuevo borra el rehacer
});

prueba("numeracion como la del paginador", () => {
  const m = new Modelo("general", doc());
  assert.deepStrictEqual(m.numeracion(), { a: "1.", a1: "a)", a1x: "", b: "2.", c: "" });
});

prueba("marcar anexo solo en el primer nivel", () => {
  const m = new Modelo("general", doc());
  assert.throws(() => m.marcarSeccion("a1", "anexo", true), /primer nivel/);
  m.marcarSeccion("b", "anexo", true);
  assert.strictEqual(m.buscar("b").sec.anexo, true);
  m.marcarSeccion("b", "anexo", false);
  assert.strictEqual(m.buscar("b").sec.anexo, undefined);
});

prueba("bloques: agregar, ids, mover entre secciones, duplicar y quitar", () => {
  const m = new Modelo("general", doc());
  const b2 = m.agregarBloque("a", null, "nota");
  assert.strictEqual(b2, "b2");
  const b3 = m.agregarBloque("a", 0, "etiqueta");
  assert.strictEqual(b3, "b3");
  assert.deepStrictEqual(m.buscar("a").sec.bloques.map((b) => b.id), ["b3", "b1", "b2"]);
  m.moverBloque("a", "b2", "b", null);                       // a otra seccion, al final
  assert.deepStrictEqual(m.buscar("b").sec.bloques.map((b) => b.id), ["b2"]);
  m.moverBloque("a", "b1", "a", null);                       // mismo lugar, al final
  assert.deepStrictEqual(m.buscar("a").sec.bloques.map((b) => b.id), ["b3", "b1"]);
  m.moverBloque("a", "b1", "a", 0);                          // al principio
  assert.deepStrictEqual(m.buscar("a").sec.bloques.map((b) => b.id), ["b1", "b3"]);
  const copia = m.duplicarBloque("a", "b1");
  assert.strictEqual(copia, "b4");
  m.quitarBloque("a", "b4");
  assert.deepStrictEqual(m.buscar("a").sec.bloques.map((b) => b.id), ["b1", "b3"]);
  assert.throws(() => m.agregarBloque("a", null, "tabla"), /todavía/);
});

prueba("bloques: mover a una seccion con el mismo id le da uno nuevo", () => {
  const m = new Modelo("general", doc());
  m.agregarBloque("b", null, "parrafo");                      // b1 en la seccion b
  m.moverBloque("a", "b1", "b", null);
  const ids2 = m.buscar("b").sec.bloques.map((b) => b.id);
  assert.strictEqual(new Set(ids2).size, 2);
  assert.strictEqual(m.buscar("a").sec.bloques.length, 0);
});

prueba("bloques: texto, tipo y con_siguiente", () => {
  const m = new Modelo("general", doc());
  m.textoBloque("a", "b1", "nuevo texto");
  m.tipoBloque("a", "b1", "etiqueta");
  assert.strictEqual(m.bloqueDe("a", "b1").bloque.tipo, "etiqueta");
  m.tipoBloque("a", "b1", "nota_destacada");
  m.conSiguiente("a", "b1", true);
  assert.strictEqual(m.bloqueDe("a", "b1").bloque.con_siguiente, true);
  m.tipoBloque("a", "b1", "etiqueta");
  assert.strictEqual(m.bloqueDe("a", "b1").bloque.con_siguiente, undefined);
  for (let i = 0; i < 4; i++) m.deshacer();                  // quedan solo el texto nuevo
  assert.strictEqual(m.bloqueDe("a", "b1").bloque.tipo, "parrafo");
  assert.strictEqual(m.bloqueDe("a", "b1").bloque.texto, "nuevo texto");
});

prueba("tablas: crear, columnas con reparto a 150 mm y celdas", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  const c4 = m.agregarColumna("b", t, null);
  assert.strictEqual(c4, "c4");
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  m.propiedadColumna("b", t, "c1", "ancho_mm", 10);
  assert.notStrictEqual(m.sumaAnchos("b", t), 150);             // editar un ancho no reparte
  m.ajustarAnchos("b", t);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  m.celdaTexto("b", t, "f1", "c2", "hola");
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c2, "hola");        // texto simple
  m.celdaPropiedad("b", t, "f1", "c2", "color", "amarillo");
  assert.deepStrictEqual(m.tablaDe("b", t).filas[0].celdas.c2, { texto: "hola", color: "amarillo" });
  m.celdaTexto("b", t, "f1", "c2", "hola\nsegunda linea");                   // una celda es un solo texto
  m.celdaPropiedad("b", t, "f1", "c2", "color", "");
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c2, "hola\nsegunda linea");
  m.celdaTexto("b", t, "f1", "c2", "hola");
  assert.strictEqual(m.contenidoColumna("b", t, "c2"), 1);
  m.quitarColumna("b", t, "c2");
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c2, undefined);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  assert.throws(() => m.propiedadColumna("b", t, "c1", "ancho_mm", 0), /mayor/);
});

prueba("tablas: la ultima columna no se quita; mover columnas y filas", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);
  m.moverColumna("b", t, "c1", 1);
  assert.deepStrictEqual(m.tablaDe("b", t).columnas.map((c) => c.id), ["c2", "c1", "c3"]);
  assert.throws(() => m.moverColumna("b", t, "c3", 1), /extremo/);
  m.quitarColumna("b", t, "c1"); m.quitarColumna("b", t, "c2");
  assert.throws(() => m.quitarColumna("b", t, "c3"), /al menos una/);
  const f2 = m.agregarFila("b", t, null);
  assert.strictEqual(f2, "f2");
  m.moverFila("b", t, "f2", -1);
  assert.deepStrictEqual(m.tablaDe("b", t).filas.map((f) => f.id), ["f2", "f1"]);
});

prueba("tablas de registro: filas nuevas arriba o abajo", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);
  assert.throws(() => m.tablaNuevasFilas("b", t, "arriba"), /registro/);
  m.tablaClase("b", t, "registro");
  assert.strictEqual(m.tablaDe("b", t).nuevas_filas, "abajo");
  assert.strictEqual(m.agregarFila("b", t, null), "f2");
  assert.deepStrictEqual(m.tablaDe("b", t).filas.map((f) => f.id), ["f1", "f2"]);
  m.tablaNuevasFilas("b", t, "arriba");
  assert.strictEqual(m.agregarFila("b", t, null), "f3");
  assert.deepStrictEqual(m.tablaDe("b", t).filas.map((f) => f.id), ["f3", "f1", "f2"]);
  m.tablaClase("b", t, "estado");
  assert.strictEqual(m.tablaDe("b", t).nuevas_filas, undefined);
});

prueba("celdas: tipo propio, tipo efectivo y primera linea", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);
  assert.strictEqual(m.tipoEfectivo("b", t, "f1", "c1"), "texto");
  m.celdaPropiedad("b", t, "f1", "c1", "tipo", "estado");
  assert.strictEqual(m.tipoEfectivo("b", t, "f1", "c1"), "estado");
  m.celdaTexto("b", t, "f1", "c1", "En uso\n22/11/2026");
  m.celdaPrimeraLinea("b", t, "f1", "c1", "Pendiente");
  assert.deepStrictEqual(m.tablaDe("b", t).filas[0].celdas.c1, { texto: "Pendiente\n22/11/2026", tipo: "estado" });
  m.propiedadColumna("b", t, "c2", "tipo", "estado");
  m.celdaPropiedad("b", t, "f1", "c2", "tipo", "texto");               // celda texto dentro de una columna estado
  assert.strictEqual(m.tipoEfectivo("b", t, "f1", "c2"), "texto");
  m.celdaPropiedad("b", t, "f1", "c2", "tipo", "");
  assert.strictEqual(m.tipoEfectivo("b", t, "f1", "c2"), "estado");
  assert.throws(() => m.celdaPropiedad("b", t, "f1", "c1", "tipo", "otro"), /no válido/);
  assert.throws(() => m.celdaPropiedad("b", t, "f1", "c1", "estilo", "texto"), /no válida/);
});

prueba("id de seccion repetido: antepone padre, abuelo y al final un numero", () => {
  const m = new Modelo("general", { formato: 1, documento: "general", secciones: [
    { id: "cuentas", titulo: "Cuentas", bloques: [], secciones: [
      { id: "cuenta-eks", titulo: "Cuenta EKS", bloques: [], secciones: [
        { id: "rol-iam", titulo: "Rol IAM", bloques: [], secciones: [] }] },
      { id: "cuenta-red", titulo: "Cuenta red", bloques: [], secciones: [] }] }] });
  const n = m.agregarSeccion("cuenta-red", "dentro", "Rol IAM");
  assert.strictEqual(n, "cuenta-red-rol-iam");
  const otra = m.agregarSeccion("cuenta-red", "dentro", "Rol IAM");
  assert.strictEqual(otra, "cuentas-cuenta-red-rol-iam");
  const ultima = m.agregarSeccion("cuenta-red", "dentro", "Rol IAM");
  assert.strictEqual(ultima, "cuentas-cuenta-red-rol-iam-2");
});

prueba("id de seccion que sigue al titulo con prefijo de padre", () => {
  const m = new Modelo("general", { formato: 1, documento: "general", secciones: [
    { id: "cuenta-eks", titulo: "Cuenta EKS", bloques: [], secciones: [
      { id: "rol-iam", titulo: "Rol IAM", bloques: [], secciones: [] },
      { id: "x", titulo: "X", bloques: [], secciones: [] }] }] });
  assert.strictEqual(m.confirmarTitulo("x", "Rol IAM"), "cuenta-eks-rol-iam");
  m.fijos = new Set(["cuenta-eks-rol-iam"]);
  assert.strictEqual(m.confirmarTitulo("cuenta-eks-rol-iam", "Otro"), "cuenta-eks-rol-iam");   // fijo
});

prueba("contadores: un id borrado no se reutiliza (bloques, filas y columnas)", () => {
  const m = new Modelo("general", doc());
  const b2 = m.agregarBloque("a", null, "nota");
  assert.strictEqual(b2, "b2");
  m.quitarBloque("a", "b2");
  assert.strictEqual(m.agregarBloque("a", null, "nota"), "b3");
  assert.strictEqual(m.buscar("a").sec.siguiente_bloque, 4);
  const t = m.agregarTabla("b", null);
  m.agregarFila("b", t, null); m.agregarFila("b", t, null);            // f2, f3
  m.quitarFila("b", t, "f3");
  assert.strictEqual(m.agregarFila("b", t, null), "f4");
  const c4 = m.agregarColumna("b", t, null);
  m.quitarColumna("b", t, c4);
  assert.strictEqual(m.agregarColumna("b", t, null), "c5");
  const copia = m.duplicarBloque("b", t);
  const tc = m.tablaDe("b", copia);
  assert.deepStrictEqual(tc.filas.map((f) => f.id), ["f1", "f2", "f3"]);
  assert.strictEqual(tc.siguiente_fila, 4);
  assert.strictEqual(tc.siguiente_columna, 6);
  // sin contador (documento viejo): empieza en el maximo + 1
  const v = new Modelo("general", { formato: 1, documento: "general", secciones: [
    { id: "a", titulo: "A", bloques: [{ tipo: "parrafo", id: "b7", texto: "x" }], secciones: [] }] });
  assert.strictEqual(v.agregarBloque("a", null, "nota"), "b8");
});

prueba("redimensionar: la vecina cede, suma fija, minimo 5 mm y medio mm", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);                                  // 50 + 50 + 50
  m.redimensionarColumna("b", t, "c1", 60.3);
  assert.deepStrictEqual(m.tablaDe("b", t).columnas.map((c) => c.ancho_mm), [60.5, 39.5, 50]);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  m.redimensionarColumna("b", t, "c2", 500);                            // tope: la vecina queda en 5 mm
  assert.deepStrictEqual(m.tablaDe("b", t).columnas.map((c) => c.ancho_mm), [60.5, 84.5, 5]);
  m.redimensionarColumna("b", t, "c1", 1);                              // minimo de la propia columna
  assert.strictEqual(m.tablaDe("b", t).columnas[0].ancho_mm, 5);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  assert.throws(() => m.redimensionarColumna("b", t, "c3", 20), /última/);
  assert.strictEqual(m.redimensionarColumna("b", t, "c1", 5), false);   // sin cambio no se registra
});

prueba("imagenes: bloque sin archivo, asignar, alto y descripcion", () => {
  const m = new Modelo("general", doc());
  const b = m.agregarImagen("b", null);
  assert.deepStrictEqual(m.imagenDe("b", b), { tipo: "imagen", id: b, alto_mm: 80, descripcion: ["Imagen pendiente"] });
  m.imagenArchivo("b", b, "img-12345678.png", 50);
  assert.strictEqual(m.imagenDe("b", b).alto_mm, 50);                  // sin imagen previa toma el alto sugerido
  m.imagenCampo("b", b, "alto_mm", 70);
  m.imagenArchivo("b", b, "otra-abcdef12.png", 20);                    // reemplazar conserva el alto del usuario
  assert.strictEqual(m.imagenDe("b", b).alto_mm, 70);
  assert.strictEqual(m.imagenDe("b", b).archivo, "otra-abcdef12.png");
  assert.throws(() => m.imagenCampo("b", b, "alto_mm", 300), /entre 0 y 247/);
  m.imagenCampo("b", b, "descripcion", ["Titulo", "", " detalle "]);
  assert.deepStrictEqual(m.imagenDe("b", b).descripcion, ["Titulo", "detalle"]);
  m.imagenCampo("b", b, "fuente_drawio", "03_Diagramas/a.drawio");
  m.imagenCampo("b", b, "fuente_drawio", "");
  assert.strictEqual(m.imagenDe("b", b).fuente_drawio, undefined);
  m.imagenArchivo("b", b, "");
  assert.strictEqual(m.imagenDe("b", b).archivo, undefined);           // vuelve el recuadro punteado
  const n = m.antes.length;
  const c = m.agregarImagen("b", 0, "nueva-aaaaaaaa.png", 33.5);       // con archivo: un solo cambio
  assert.strictEqual(m.antes.length, n + 1);
  assert.strictEqual(m.buscar("b").sec.bloques[0].id, c);
  assert.strictEqual(m.imagenDe("b", c).alto_mm, 33.5);
  m.imagenArchivo("b", c, "x-bbbbbbbb.png", 5);
  m.imagenCampo("b", c, "alto_mm", 247);
  assert.throws(() => m.imagenDe("a", "b1"), /No se encontró la imagen/);
});

prueba("portada: agregar, editar, ordenar y quitar; la version y la fecha no se tocan", () => {
  const m = new Modelo("general", { formato: 1, documento: "general", secciones: [], portada: [
    { etiqueta: "Proyecto", valor: "P" }, { etiqueta: "Versión", automatico: "version" }, { etiqueta: "Fecha", automatico: "fecha" }] });
  const i = m.portadaAgregar();
  assert.strictEqual(i, 3);
  m.portadaEditar(3, "etiqueta", " Líder ");
  m.portadaEditar(3, "valor", "Persona");
  assert.deepStrictEqual(m.doc.portada[3], { etiqueta: "Líder", valor: "Persona" });
  assert.throws(() => m.portadaEditar(3, "etiqueta", "  "), /etiqueta/);
  assert.throws(() => m.portadaEditar(1, "etiqueta", "X"), /no se editan/);
  assert.throws(() => m.portadaQuitar(2), /no se quitan/);
  m.portadaMover(3, -1);                                               // ordenar vale para todos
  assert.deepStrictEqual(m.doc.portada.map((c) => c.etiqueta), ["Proyecto", "Versión", "Líder", "Fecha"]);
  m.portadaMover(1, -1);
  assert.strictEqual(m.doc.portada[0].etiqueta, "Versión");
  assert.throws(() => m.portadaMover(0, -1), /extremo/);
  m.portadaQuitar(2);
  assert.deepStrictEqual(m.doc.portada.map((c) => c.etiqueta), ["Versión", "Proyecto", "Fecha"]);
});

prueba("estados: agregar, color, uso, renombrar con sus celdas y quitar", () => {
  const m = new Modelo("general", doc());
  m.doc.estados = [{ texto: "En uso", color: "ninguno" }, { texto: "Pendiente", color: "amarillo" }];
  const t = m.agregarTabla("b", null);
  m.propiedadColumna("b", t, "c1", "tipo", "estado");
  m.celdaTexto("b", t, "f1", "c1", "En uso\n22/11/2026");
  m.celdaTexto("b", t, "f1", "c2", "En uso");                             // columna de texto: no cuenta
  m.celdaPropiedad("b", t, "f1", "c3", "tipo", "estado");
  m.celdaTexto("b", t, "f1", "c3", "En uso");                             // celda estado en columna de texto: cuenta
  assert.strictEqual(m.usoEstado("En uso"), 2);
  assert.strictEqual(m.usoEstado("Pendiente"), 0);
  m.estadoRenombrar(0, "Vigente");
  assert.strictEqual(m.doc.estados[0].texto, "Vigente");
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c1, "Vigente\n22/11/2026");   // solo la primera linea
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c2, "En uso");
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c3.texto, "Vigente");
  assert.throws(() => m.estadoRenombrar(0, "Pendiente"), /Ya existe/);
  assert.throws(() => m.estadoRenombrar(0, " "), /necesita/);
  m.estadoColor(1, "gris");
  assert.throws(() => m.estadoColor(1, "rojo"), /no válido/);
  const nuevo = m.estadoAgregar();
  assert.strictEqual(m.doc.estados[nuevo].texto, "Nuevo estado");
  assert.strictEqual(m.doc.estados[m.estadoAgregar()].texto, "Nuevo estado 2");
  m.estadoQuitar(0);
  assert.deepStrictEqual(m.doc.estados.map((e) => e.texto), ["Pendiente", "Nuevo estado", "Nuevo estado 2"]);
  assert.strictEqual(m.tablaDe("b", t).filas[0].celdas.c1, "Vigente\n22/11/2026");   // las celdas no se tocan al quitar
});

prueba("mover un bloque de imagen es una sola operacion (un paso en deshacer, sin duplicar)", () => {
  const m = new Modelo("general", doc());
  const b = m.agregarImagen("a", null, "x-12345678.png", 50);
  const total = () => m.doc.secciones.concat(m.doc.secciones[0].secciones).reduce((n, s) => n + (s.bloques || []).length, 0);
  const antes = total(), pasos = m.antes.length;
  const nuevo = m.moverBloque("a", b, "b", null);
  assert.strictEqual(m.antes.length, pasos + 1);
  assert.strictEqual(total(), antes);
  assert.deepStrictEqual(m.buscar("b").sec.bloques.map((x) => x.archivo), ["x-12345678.png"]);
  assert.strictEqual(m.buscar("a").sec.bloques.some((x) => x.archivo), false);
  m.deshacer();
  assert.strictEqual(m.buscar("a").sec.bloques.some((x) => x.archivo), true);
  assert.strictEqual(m.buscar("b").sec.bloques.length, 0);
  assert.strictEqual(typeof nuevo, "string");
});

prueba("las imagenes del historial incluyen las de pasos que ya no estan en el documento", () => {
  const m = new Modelo("general", doc());
  const b = m.agregarImagen("a", null, "vieja-11111111.png", 50);
  m.imagenArchivo("a", b, "nueva-22222222.png");
  assert.deepStrictEqual(m.imagenesEnHistorial().sort(), ["nueva-22222222.png", "vieja-11111111.png"]);
  m.deshacer(); m.deshacer();                               // el documento ya no tiene ninguna; el rehacer si
  assert.deepStrictEqual(m.imagenesEnHistorial().sort(), ["nueva-22222222.png", "vieja-11111111.png"]);
  m.agregarImagen("a", null, "otra-33333333.png", 50);       // un cambio nuevo vacia el rehacer
  assert.deepStrictEqual(m.imagenesEnHistorial().sort(), ["otra-33333333.png"]);
});

function docBuscar() {
  return { formato: 1, documento: "general", secciones: [
    { id: "a", titulo: "Version 20240101-v01", bloques: [
        { tipo: "parrafo", id: "b1", texto: "Ver [Version](#a) y {{version_repositorio}}. Version 20240101-v01, VERSION y reversion." },
        { tipo: "imagen", id: "b2", alto_mm: 50, descripcion: ["Linea con version", "Otra"] },
        { tipo: "tabla", id: "b3", clase: "registro",
          columnas: [{ id: "c1", titulo: "Version", tipo: "texto", ancho_mm: 75 }, { id: "c2", titulo: "Estado", tipo: "estado", ancho_mm: 75 }],
          filas: [{ id: "f1", celdas: { c1: "version 2", c2: "version" } }] }],
      secciones: [] }] };
}

prueba("buscar: orden, mayusculas, palabra completa y textos protegidos", () => {
  const m = new Modelo("general", docBuscar());
  const todas = m.buscarTexto("version");
  // titulo(1) + parrafo: "Version"(label), "Version", "VERSION", "reversion" (el destino #a y {{...}} no cuentan)
  assert.deepStrictEqual(todas.map((c) => c.ref), ["s:a", "b:a:b1", "b:a:b1", "b:a:b1", "b:a:b1", "b:a:b2", "h:a:b3:c1", "c:a:b3:f1:c1"]);
  assert.deepStrictEqual(todas.filter((c) => c.ref === "b:a:b1").map((c) => c.n), [0, 1, 2, 3]);
  assert.strictEqual(m.buscarTexto("version", { mayus: true }).length, 3);
  assert.strictEqual(m.buscarTexto("version", { palabra: true }).length, 7);
  assert.strictEqual(m.buscarTexto("").length, 0);
  assert.strictEqual(m.buscarTexto("a.b").length, 0);                // sin regex: el punto es literal
});

prueba("reemplazar una coincidencia y deshacer", () => {
  const m = new Modelo("general", docBuscar());
  const c = m.buscarTexto("20240101-v01")[1];                          // la del parrafo
  assert.strictEqual(c.ref, "b:a:b1");
  m.reemplazarUna(c, "20241231-v02");
  assert.ok(m.doc.secciones[0].bloques[0].texto.includes("Version 20241231-v02, VERSION"));
  assert.strictEqual(m.doc.secciones[0].titulo, "Version 20240101-v01");
  m.deshacer();
  assert.ok(m.doc.secciones[0].bloques[0].texto.includes("20240101-v01"));
});

prueba("reemplazar todas: un solo deshacer, sin tocar ids, enlaces ni estados", () => {
  const m = new Modelo("general", docBuscar());
  m.fijos.add("a");
  const pasos = m.antes.length;
  const n = m.reemplazarTodas("version", "edicion", { palabra: true });
  assert.strictEqual(n, 7);
  assert.strictEqual(m.antes.length, pasos + 1);
  const b = m.doc.secciones[0].bloques;
  assert.ok(b[0].texto.includes("[edicion](#a)") && b[0].texto.includes("{{version_repositorio}}") && b[0].texto.includes("reversion"));
  assert.strictEqual(b[2].filas[0].celdas.c2, "version");              // celda de estado intacta
  assert.strictEqual(b[2].filas[0].celdas.c1, "edicion 2");
  assert.strictEqual(m.doc.secciones[0].id, "a");                      // el titulo cambio; el id es fijo (ya publicado)
  m.deshacer();
  assert.strictEqual(m.buscarTexto("edicion").length, 0);
});

prueba("reemplazar en un titulo sin version guardada regenera el id y sus enlaces", () => {
  const m = new Modelo("general", { formato: 1, documento: "general", secciones: [
    { id: "alfa", titulo: "Alfa", bloques: [{ tipo: "parrafo", id: "b1", texto: "ir a [Alfa](#alfa)" }], secciones: [] }] });
  m.reemplazarTodas("Alfa", "Omega", {});
  assert.strictEqual(m.doc.secciones[0].id, "omega");
  assert.strictEqual(m.doc.secciones[0].bloques[0].texto, "ir a [Omega](#omega)");
});

prueba("numeracion: las subsecciones de una seccion con sin_numeracion_hijas no llevan letra ni numero", () => {
  const m = new Modelo("general", doc());
  assert.deepStrictEqual(["a", "a1", "a1x", "b", "c"].map((i) => m.numeracion()[i]), ["1.", "a)", "", "2.", ""]);
  m.marcarSeccion("a", "sin_numeracion_hijas", true);
  assert.deepStrictEqual(["a", "a1", "a1x", "b", "c"].map((i) => m.numeracion()[i]), ["1.", "", "", "2.", ""]);
  m.agregarSeccion("b", "dentro", "Hija de beta");             // el resto sigue sin saltos
  assert.strictEqual(m.numeracion()["hija-de-beta"], "a)");
  m.marcarSeccion("a", "sin_numeracion_hijas", false);
  assert.strictEqual(m.numeracion()["a1"], "a)");
});

prueba("sin_numeracion_hijas: solo el nivel 1 y se quita al bajar de nivel", () => {
  const m = new Modelo("general", doc());
  assert.throws(() => m.marcarSeccion("a1", "sin_numeracion_hijas", true), /primer nivel/);
  m.marcarSeccion("c", "sin_numeracion_hijas", true);
  m.moverSeccion("c", "b", "dentro");
  assert.strictEqual(m.buscar("c").sec.sin_numeracion_hijas, undefined);
});

/* ---------- ajustes de tablas: ancho minimo, autoajuste, rangos y pegado ---------- */
/* Medidor de mentira: el minimo es 2 mm por letra de la palabra mas larga de la cabecera (mas 3 mm de relleno);
   el contenido, 1 mm por letra del texto mas largo de la columna. */
function conMedidor(m) {
  const col = (sid, bid, cid) => m.columnaDe(sid, bid, cid).c;
  m.medidor = {
    minimo: (sid, bid, cid) => 3 + 2 * Math.max.apply(null, col(sid, bid, cid).titulo.split(/\s+/).map((w) => w.length)),
    contenido: (sid, bid, cid) => {
      const t = m.tablaDe(sid, bid);
      const textos = [col(sid, bid, cid).titulo].concat(t.filas.map((f) => m.valorCelda(sid, bid, f.id, cid).texto));
      return 3 + Math.max.apply(null, textos.map((x) => Math.max.apply(null, x.split("\n").map((l) => l.length))));
    },
  };
  return m;
}

prueba("ancho minimo: la palabra mas larga de la cabecera; cabecera vacia, 5 mm", () => {
  const m = conMedidor(new Modelo("general", doc()));
  const t = m.agregarTabla("b", null);
  m.propiedadColumna("b", t, "c1", "titulo", "Nombre del recurso");       // palabra mas larga: "recurso" (7) -> 3 + 14
  assert.strictEqual(m.anchoMinimo("b", t, "c1"), 17);
  m.propiedadColumna("b", t, "c2", "titulo", "");
  assert.strictEqual(m.anchoMinimo("b", t, "c2"), 5);
  m.propiedadColumna("b", t, "c3", "titulo", "Identificador");           // 13 letras -> 29 mm
  assert.strictEqual(m.anchoMinimo("b", t, "c3"), 29);
  const sin = new Modelo("general", doc());                                 // sin medidor: el minimo de siempre
  const t2 = sin.agregarTabla("b", null);
  assert.strictEqual(sin.anchoMinimo("b", t2, "c1"), 5);
});

prueba("ancho minimo: al escribir el ancho, al redimensionar y con la vecina", () => {
  const m = conMedidor(new Modelo("general", doc()));
  const t = m.agregarTabla("b", null);
  m.propiedadColumna("b", t, "c1", "titulo", "Identificador");           // minimo 29
  m.propiedadColumna("b", t, "c2", "titulo", "Estado");                  // minimo 15
  assert.throws(() => m.propiedadColumna("b", t, "c1", "ancho_mm", 28), /mínimo.*29/);
  assert.strictEqual(m.tablaDe("b", t).columnas[0].ancho_mm, 50);        // no cambio nada
  m.propiedadColumna("b", t, "c1", "ancho_mm", 29);
  assert.strictEqual(m.tablaDe("b", t).columnas[0].ancho_mm, 29);
  m.ajustarAnchos("b", t);
  m.redimensionarColumna("b", t, "c1", 1);                               // arrastrando hacia la izquierda: se queda en 29
  assert.strictEqual(m.tablaDe("b", t).columnas[0].ancho_mm, 29);
  m.redimensionarColumna("b", t, "c1", 500);                             // y la vecina no baja de 15
  assert.strictEqual(m.tablaDe("b", t).columnas[1].ancho_mm, 15);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
});

prueba("autoajustar: reparte lo que ya suman segun el contenido y respeta minimos", () => {
  const m = conMedidor(new Modelo("general", doc()));
  const t = m.agregarTabla("b", null);
  m.propiedadColumna("b", t, "c1", "titulo", "Id");                       // minimo 7
  m.propiedadColumna("b", t, "c2", "titulo", "Descripcion");              // minimo 25
  m.celdaTexto("b", t, "f1", "c1", "x".repeat(10));                       // necesita 13
  m.celdaTexto("b", t, "f1", "c2", "y".repeat(60));                       // necesita 63
  const antes = m.tablaDe("b", t).columnas.map((c) => c.ancho_mm);        // 50, 50, 50
  const pasos = m.antes.length;
  m.autoajustarColumnas("b", t, ["c1", "c2"]);
  const a = m.tablaDe("b", t).columnas.map((c) => c.ancho_mm);
  assert.strictEqual(a[2], antes[2]);                                      // la no seleccionada no cambia
  assert.strictEqual(a[0] + a[1], 100);                                    // las seleccionadas suman lo mismo
  assert.strictEqual(m.sumaAnchos("b", t), 150);
  assert.ok(a[1] > a[0] && a[0] >= 7 && a[1] >= 25, JSON.stringify(a));
  assert.deepStrictEqual(a.map((x) => x * 2 === Math.round(x * 2)), [true, true, true]);   // a medio milimetro
  assert.strictEqual(m.antes.length, pasos + 1);                           // un solo paso
  m.deshacer();
  assert.deepStrictEqual(m.tablaDe("b", t).columnas.map((c) => c.ancho_mm), antes);
  // una columna con poco contenido no baja de su minimo aunque le toque menos
  m.celdaTexto("b", t, "f1", "c1", "x");
  m.celdaTexto("b", t, "f1", "c2", "y".repeat(400));
  m.autoajustarColumnas("b", t, ["c1", "c2"]);
  const b = m.tablaDe("b", t).columnas.map((c) => c.ancho_mm);
  assert.strictEqual(b[0], 7);
  assert.strictEqual(b[0] + b[1], 100);
  assert.throws(() => m.autoajustarColumnas("b", t, ["c1"]), /dos o más/);
  assert.throws(() => new Modelo("g", doc()).autoajustarColumnas("b", "x", ["c1", "c2"]));
});

prueba("autoajustar: tres columnas seleccionadas y rango de encabezados", () => {
  const m = conMedidor(new Modelo("general", doc()));
  const t = m.agregarTabla("b", null);
  assert.deepStrictEqual(m.rangoColumnas("b", t, "c3", "c1"), ["c1", "c2", "c3"]);
  assert.deepStrictEqual(m.rangoColumnas("b", t, "c2", "c2"), ["c2"]);
  m.agregarColumna("b", t, null);                                          // c4; reparte los 150 mm
  const antes = m.tablaDe("b", t).columnas.map((c) => c.ancho_mm);
  m.autoajustarColumnas("b", t, ["c2", "c3", "c4"]);
  const a = m.tablaDe("b", t).columnas.map((c) => c.ancho_mm);
  assert.strictEqual(a[0], antes[0]);
  assert.strictEqual(a[1] + a[2] + a[3], antes[1] + antes[2] + antes[3]);
  assert.strictEqual(m.sumaAnchos("b", t), 150);
});

prueba("rangos de celdas: rectangulo en cualquier sentido", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);
  m.agregarFila("b", t, null); m.agregarFila("b", t, null);                // f1, f2, f3
  assert.deepStrictEqual(m.rangoCeldas("b", t, { fid: "f1", cid: "c1" }, { fid: "f2", cid: "c2" }), { filas: ["f1", "f2"], columnas: ["c1", "c2"] });
  assert.deepStrictEqual(m.rangoCeldas("b", t, { fid: "f3", cid: "c3" }, { fid: "f2", cid: "c2" }), { filas: ["f2", "f3"], columnas: ["c2", "c3"] });
  assert.throws(() => m.rangoCeldas("b", t, { fid: "f9", cid: "c1" }, { fid: "f1", cid: "c1" }), /fila/);
});

prueba("copiar y pegar celdas: texto, tipo y color fijo; filas nuevas; columnas que no caben; un solo paso", () => {
  const m = new Modelo("general", doc());
  const o = m.agregarTabla("b", null);                                     // origen: columnas texto
  m.agregarFila("b", o, null);
  m.propiedadColumna("b", o, "c3", "tipo", "identificador");
  m.celdaTexto("b", o, "f1", "c1", "uno");
  m.celdaTexto("b", o, "f1", "c2", "dos\nlinea");
  m.celdaPropiedad("b", o, "f1", "c2", "color", "amarillo");
  m.celdaTexto("b", o, "f1", "c3", "tres");
  m.celdaPropiedad("b", o, "f2", "c1", "tipo", "estado");
  m.celdaTexto("b", o, "f2", "c1", "Estable");
  m.celdaPropiedad("b", o, "f2", "c1", "color", "gris");
  const copia = m.copiarCeldas("b", o, { fid: "f1", cid: "c1" }, { fid: "f2", cid: "c3" });
  assert.deepStrictEqual(copia[0], [{ texto: "uno", tipo: "texto", color: "" }, { texto: "dos\nlinea", tipo: "texto", color: "amarillo" }, { texto: "tres", tipo: "identificador", color: "" }]);
  assert.deepStrictEqual(copia[1][0], { texto: "Estable", tipo: "estado", color: "gris" });
  // destino: otra tabla de 3 columnas y 1 fila; se pega desde la columna 2 (cabe una de tres) y faltan filas
  const d = m.agregarTabla("b", null);
  m.propiedadColumna("b", d, "c2", "tipo", "identificador");
  const pasos = m.antes.length;
  const r = m.pegarCeldas("b", d, "f1", "c2", copia);
  assert.strictEqual(m.antes.length, pasos + 1);                           // un solo paso en deshacer
  assert.strictEqual(r.filasNuevas, 1);
  assert.strictEqual(r.columnasDescartadas, 1);
  assert.deepStrictEqual(r.desde, { fid: "f1", cid: "c2" });
  assert.deepStrictEqual(r.hasta, { fid: "f2", cid: "c3" });
  assert.strictEqual(m.tablaDe("b", d).filas.length, 2);
  // c2 del destino es identificador: el texto de origen (tipo texto) lleva su tipo propio; el color fijo se conserva
  assert.deepStrictEqual(m.tablaDe("b", d).filas[0].celdas.c2, { texto: "uno", tipo: "texto" });
  assert.deepStrictEqual(m.tablaDe("b", d).filas[0].celdas.c3, { texto: "dos\nlinea", color: "amarillo" });   // c3 es texto: igual que la columna
  assert.strictEqual(m.tablaDe("b", d).filas[1].celdas.c1, undefined);
  assert.deepStrictEqual(m.tablaDe("b", d).filas[1].celdas.c2, { texto: "Estable", tipo: "estado", color: "gris" });
  m.deshacer();
  assert.strictEqual(m.tablaDe("b", d).filas.length, 1);
  assert.deepStrictEqual(m.tablaDe("b", d).filas[0].celdas, {});
  // pegar en la misma tabla, desde la celda de arriba a la izquierda
  m.pegarCeldas("b", o, "f2", "c1", [[{ texto: "pegado", tipo: "texto", color: "" }]]);
  assert.strictEqual(m.tablaDe("b", o).filas[1].celdas.c1, "pegado");
  assert.throws(() => m.pegarCeldas("b", o, "f1", "c1", []), /No hay celdas/);
});

prueba("vaciar celdas de un rango en un solo paso, conservando color y tipo", () => {
  const m = new Modelo("general", doc());
  const t = m.agregarTabla("b", null);
  m.celdaTexto("b", t, "f1", "c1", "a"); m.celdaTexto("b", t, "f1", "c2", "b"); m.celdaTexto("b", t, "f1", "c3", "c");
  m.celdaPropiedad("b", t, "f1", "c2", "color", "gris");
  const pasos = m.antes.length;
  m.vaciarCeldas("b", t, { fid: "f1", cid: "c1" }, { fid: "f1", cid: "c2" });
  assert.strictEqual(m.antes.length, pasos + 1);
  assert.strictEqual(m.valorCelda("b", t, "f1", "c1").texto, "");
  assert.deepStrictEqual(m.valorCelda("b", t, "f1", "c2"), { texto: "", color: "gris", tipo: "" });
  assert.strictEqual(m.valorCelda("b", t, "f1", "c3").texto, "c");
});

console.log("\n" + pruebas + " pruebas del modelo correctas");
