/* Modelo de un documento: cambios, historial (deshacer y rehacer) y reglas del arbol de
   secciones. No toca la pantalla ni el servidor. */
(function (raiz) {
  "use strict";

  const MAX_NIVEL = 3;
  const MAX_HISTORIAL = 200;
  const ANCHO_MINIMO = 5;
  const ALTO_UTIL = 247;          // mm de la hoja
  const ALTO_IMAGEN = 80;         // mm de una imagen nueva sin archivo
  const TEXTOS_NUEVOS = {
    parrafo: "Nuevo párrafo",
    nota: "Nueva nota",
    nota_destacada: "Nueva nota destacada",
    etiqueta: "Nueva etiqueta",
  };

  function quitarTildes(texto) { return texto.normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /* Identificador estable a partir de un titulo: minusculas, sin tildes, con guiones. */
  function slug(texto) {
    const t = quitarTildes(String(texto)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return t || "seccion";
  }

  /* Expresion de busqueda de texto literal; null si no hay nada que buscar. */
  function construirBusqueda(consulta, opciones) {
    if (!consulta) return null;
    const lit = String(consulta).replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
    const letra = "[\\p{L}\\p{N}_]";
    const fuente = opciones.palabra ? "(?<!" + letra + ")" + lit + "(?!" + letra + ")" : lit;
    return new RegExp(fuente, "gu" + (opciones.mayus ? "" : "i"));
  }

  /* Tramos del texto que no se pueden reemplazar: marcas {{...}} y destinos de enlaces internos (#id). */
  function tramosProtegidos(texto) {
    const tramos = [];
    const re = /\{\{[^}]*\}\}|\]\(#[^)]*\)/g;
    let m;
    while ((m = re.exec(texto))) tramos.push([m.index, m.index + m[0].length]);
    return tramos;
  }

  /* [inicio, fin] de cada coincidencia que no toca un tramo protegido. */
  function coincidenciasEn(texto, re) {
    const protegidos = tramosProtegidos(texto);
    const salida = [];
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(texto))) {
      if (!m[0].length) { re.lastIndex++; continue; }
      const i = m.index, f = i + m[0].length;
      if (!protegidos.some(([a, b]) => i < b && f > a)) salida.push([i, f]);
    }
    return salida;
  }

  class Modelo {
    constructor(nombre, doc) {
      this.nombre = nombre;
      this.doc = doc;
      this.antes = [];
      this.despues = [];
      this.fijos = new Set();           // ids que ya estan en alguna version guardada: no cambian
      this.oyentes = [];
      this.medidor = null;              // { minimo(sid, bid, cid), contenido(sid, bid, cid) } en mm; lo pone la interfaz
    }

    alCambiar(fn) { this.oyentes.push(fn); }
    avisar(motivo) { this.oyentes.forEach((f) => f(motivo)); }

    /* ---------- historial ---------- */
    puedeDeshacer() { return this.antes.length > 0; }
    puedeRehacer() { return this.despues.length > 0; }

    /* Aplica un cambio. Si lanza un error, el documento vuelve a como estaba. */
    cambiar(fn) {
      const instantanea = JSON.stringify(this.doc);
      try { fn(); } catch (e) { this.doc = JSON.parse(instantanea); throw e; }
      if (JSON.stringify(this.doc) === instantanea) return false;
      this.antes.push(instantanea);
      if (this.antes.length > MAX_HISTORIAL) this.antes.shift();
      this.despues = [];
      this.avisar("cambio");
      return true;
    }

    deshacer() {
      if (!this.puedeDeshacer()) return false;
      this.despues.push(JSON.stringify(this.doc));
      this.doc = JSON.parse(this.antes.pop());
      this.avisar("deshacer");
      return true;
    }

    rehacer() {
      if (!this.puedeRehacer()) return false;
      this.antes.push(JSON.stringify(this.doc));
      this.doc = JSON.parse(this.despues.pop());
      this.avisar("rehacer");
      return true;
    }

    /* Nombres de archivo de imagen en el documento y en todo su historial. */
    imagenesEnHistorial() {
      const nombres = new Set();
      [JSON.stringify(this.doc)].concat(this.antes, this.despues).forEach((s) => {
        for (const m of s.matchAll(/"archivo":("(?:[^"\\]|\\.)*")/g)) {
          const n = JSON.parse(m[1]).split("/").pop();
          if (n) nombres.add(n);
        }
      });
      return Array.from(nombres);
    }

    esFijo(id) { return this.fijos.has(id); }

    /* ---------- consultas del arbol ---------- */
    buscar(id, lista, nivel, padre) {
      lista = lista || this.doc.secciones;
      nivel = nivel || 1;
      for (let i = 0; i < lista.length; i++) {
        const s = lista[i];
        if (s.id === id) return { sec: s, lista: lista, indice: i, nivel: nivel, padre: padre || null };
        const r = this.buscar(id, s.secciones || [], nivel + 1, s);
        if (r) return r;
      }
      return null;
    }

    altura(sec) {
      let h = 0;
      (sec.secciones || []).forEach((c) => { h = Math.max(h, this.altura(c)); });
      return h + 1;
    }

    idsDe(sec, salida) {
      salida = salida || [];
      salida.push(sec.id);
      (sec.secciones || []).forEach((c) => this.idsDe(c, salida));
      return salida;
    }

    todosIds() {
      const ids = new Set(this.doc.ids_retirados || []);
      this.doc.secciones.forEach((s) => this.idsDe(s).forEach((i) => ids.add(i)));
      return ids;
    }

    /* Cuantos bloques y subsecciones se borrarian al quitar una seccion. */
    contenidoDe(id) {
      const r = this.buscar(id);
      let bloques = 0, subsecciones = 0;
      const contar = (s, esRaiz) => {
        bloques += (s.bloques || []).length;
        (s.secciones || []).forEach((c) => { subsecciones++; contar(c, false); });
      };
      contar(r.sec, true);
      return { bloques: bloques, subsecciones: subsecciones };
    }

    /* Numeracion como la del paginador: 1., a) y sin numero en nivel 3, anexos y subsecciones de una
       seccion con sin_numeracion_hijas. */
    numeracion() {
      const m = {};
      let n1 = 0;
      this.doc.secciones.forEach((s) => {
        if (s.anexo) m[s.id] = ""; else { n1++; m[s.id] = n1 + "."; }
        (s.secciones || []).forEach((c, i) => {
          m[c.id] = s.sin_numeracion_hijas ? "" : String.fromCharCode(97 + i) + ")";
          (c.secciones || []).forEach((d) => { m[d.id] = ""; });
        });
      });
      return m;
    }

    /* Ids de las secciones desde la raiz hasta la indicada (incluida). */
    rutaDe(id, lista, previa) {
      lista = lista || this.doc.secciones;
      previa = previa || [];
      for (const s of lista) {
        if (s.id === id) return previa.concat([id]);
        const r = this.rutaDe(id, s.secciones || [], previa.concat([s.id]));
        if (r) return r;
      }
      return null;
    }

    /* Ancestros de una seccion, del padre hacia arriba. */
    ancestrosDe(id) {
      const r = this.rutaDe(id);
      return r ? r.slice(0, -1).reverse() : [];
    }

    /* Ancestros de una seccion nueva segun donde se inserta (ver ubicar). */
    ancestrosDestino(refId, zona) {
      if (!refId) return [];
      return zona === "dentro" ? [refId].concat(this.ancestrosDe(refId)) : this.ancestrosDe(refId);
    }

    /* Id libre a partir de un titulo. Si choca se antepone el id del padre (cuenta-eks-rol-iam),
       luego tambien el del abuelo y, como ultimo recurso, un sufijo numerico.
       ancestros: ids del padre hacia arriba. */
    idUnico(base, excepto, reservados, ancestros) {
      const usados = this.todosIds();
      if (reservados) reservados.forEach((i) => usados.add(i));
      if (excepto) usados.delete(excepto);
      if (!usados.has(base)) return base;
      let candidato = base;
      for (const a of (ancestros || [])) {
        candidato = a + "-" + candidato;
        if (!usados.has(candidato)) return candidato;
      }
      let n = 2;
      while (usados.has(candidato + "-" + n)) n++;
      return candidato + "-" + n;
    }

    /* ---------- reglas de posicion ----------
       zona: "antes" o "despues" (hermana de refId) o "dentro" (hija, al final).
       refId vacio: al final del primer nivel. */
    ubicar(refId, zona) {
      if (!refId) return { lista: this.doc.secciones, indice: this.doc.secciones.length, nivel: 1 };
      const r = this.buscar(refId);
      if (!r) throw new Error("No se encontró la sección de destino.");
      if (zona === "antes") return { lista: r.lista, indice: r.indice, nivel: r.nivel };
      if (zona === "despues") return { lista: r.lista, indice: r.indice + 1, nivel: r.nivel };
      if (!r.sec.secciones) r.sec.secciones = [];
      return { lista: r.sec.secciones, indice: r.sec.secciones.length, nivel: r.nivel + 1 };
    }

    nivelDestino(refId, zona) {
      if (!refId) return 1;
      const r = this.buscar(refId);
      if (!r) return 0;
      return zona === "dentro" ? r.nivel + 1 : r.nivel;
    }

    /* Texto con el motivo por el que no se puede mover, o null si se puede. */
    motivoNoMover(id, refId, zona) {
      const o = this.buscar(id);
      if (!o) return "No se encontró la sección.";
      if (refId === id) return "Una sección no se puede mover dentro de sí misma.";
      if (refId && this.buscar(refId, o.sec.secciones || [], o.nivel + 1, o.sec)) {
        return "Una sección no se puede mover dentro de sus propias subsecciones.";
      }
      const nivel = this.nivelDestino(refId, zona);
      if (nivel === 0) return "No se encontró la sección de destino.";
      if (nivel + this.altura(o.sec) - 1 > MAX_NIVEL) return "Las secciones admiten hasta 3 niveles.";
      return null;
    }

    motivoNoAgregar(refId, zona) {
      const nivel = this.nivelDestino(refId, zona);
      if (nivel === 0) return "No se encontró la sección de destino.";
      return nivel > MAX_NIVEL ? "Las secciones admiten hasta 3 niveles." : null;
    }

    /* ---------- operaciones ---------- */
    agregarSeccion(refId, zona, titulo) {
      titulo = titulo || "Nueva sección";
      let nuevoId = null;
      this.cambiar(() => {
        const motivo = this.motivoNoAgregar(refId, zona);
        if (motivo) throw new Error(motivo);
        const d = this.ubicar(refId, zona);
        nuevoId = this.idUnico(slug(titulo), null, null, this.ancestrosDestino(refId, zona));
        d.lista.splice(d.indice, 0, { id: nuevoId, titulo: titulo, bloques: [], secciones: [] });
      });
      return nuevoId;
    }

    moverSeccion(id, refId, zona) {
      return this.cambiar(() => {
        const motivo = this.motivoNoMover(id, refId, zona);
        if (motivo) throw new Error(motivo);
        const o = this.buscar(id);
        o.lista.splice(o.indice, 1);
        const d = this.ubicar(refId, zona);
        d.lista.splice(d.indice, 0, o.sec);
        if (d.nivel !== 1) { delete o.sec.anexo; delete o.sec.sin_numeracion_hijas; }
      });
    }

    /* Cambia el titulo. Mientras la seccion no este en ninguna version guardada, su
       identificador se regenera a partir del titulo (y los enlaces internos que la nombraban
       se actualizan); desde la primera version guardada queda fijo. Devuelve el identificador. */
    confirmarTitulo(id, titulo) {
      let idFinal = id;
      this.cambiar(() => { idFinal = this.fijarTitulo(id, titulo); });
      return idFinal;
    }

    /* Pone el titulo y ajusta el id como confirmarTitulo, pero sin abrir un cambio propio. */
    fijarTitulo(id, titulo) {
      const r = this.buscar(id);
      r.sec.titulo = titulo;
      if (this.esFijo(id)) return id;
      const nuevo = this.idUnico(slug(titulo), id, null, this.ancestrosDe(id));
      if (nuevo === id) return id;
      r.sec.id = nuevo;
      this.reescribirEnlaces(this.doc, id, nuevo);
      return nuevo;
    }

    /* ---------- buscar y reemplazar ----------
       Solo texto visible: titulos de seccion, textos de bloque, lineas de descripcion de imagen,
       titulos de columna y celdas de texto o identificador. No se tocan ids, enlaces internos
       (#id), marcas {{...}}, celdas de estado ni campos de estructura. */
    camposTexto() {
      const campos = [];
      const agregar = (ref, sel, get, set) => campos.push({ ref: ref, sel: sel, get: get, set: set });
      const recorrer = (lista) => lista.forEach((sec) => {
        agregar("s:" + sec.id, { tipo: "seccion", id: sec.id }, () => sec.titulo, (v) => { this.fijarTitulo(sec.id, v); });
        (sec.bloques || []).forEach((b) => {
          const sid = sec.id, bid = b.id;
          const blq = { tipo: "bloque", sid: sid, bid: bid }, ref = "b:" + sid + ":" + bid;
          if (b.tipo === "tabla") return this.camposTabla(b, sid, agregar);
          if (b.tipo === "imagen") {
            if (typeof b.descripcion === "string") agregar(ref, blq, () => b.descripcion, (v) => { b.descripcion = v; });
            else (b.descripcion || []).forEach((_, i) => agregar(ref, blq, () => b.descripcion[i], (v) => { b.descripcion[i] = v; }));
          } else if (typeof b.texto === "string") agregar(ref, blq, () => b.texto, (v) => { b.texto = v; });
        });
        recorrer(sec.secciones || []);
      });
      recorrer(this.doc.secciones || []);
      this.rotulosCampos(campos);
      return campos;
    }

    camposTabla(t, sid, agregar) {
      (t.columnas || []).forEach((c) => agregar("h:" + sid + ":" + t.id + ":" + c.id,
        { tipo: "columna", sid: sid, bid: t.id, cid: c.id }, () => c.titulo || "", (v) => { c.titulo = v; }));
      (t.filas || []).forEach((f) => (t.columnas || []).forEach((c) => {
        const v = f.celdas ? f.celdas[c.id] : undefined;
        if (v === undefined || v === null) return;
        const tipo = (typeof v === "object" && v.tipo) || c.tipo;
        if (tipo === "estado") return;
        agregar("c:" + sid + ":" + t.id + ":" + f.id + ":" + c.id,
          { tipo: "celda", sid: sid, bid: t.id, fid: f.id, cid: c.id },
          () => { const x = f.celdas[c.id]; return typeof x === "object" ? (x.texto || "") : String(x); },
          (nuevo) => { const x = f.celdas[c.id]; if (typeof x === "object") x.texto = nuevo; else f.celdas[c.id] = nuevo; });
      }));
    }

    /* Texto corto de "donde esta" cada campo: la seccion que lo contiene. */
    rotulosCampos(campos) {
      const numeros = this.numeracion();
      campos.forEach((c) => {
        const id = c.sel.tipo === "seccion" ? c.sel.id : c.sel.sid;
        const r = this.buscar(id);
        const n = numeros[id] ? numeros[id] + " " : "";
        const tipo = { seccion: "Título", bloque: "Texto", celda: "Celda", columna: "Encabezado" }[c.sel.tipo];
        c.donde = tipo + " · " + n + (r ? r.sec.titulo : "");
      });
    }

    /* Coincidencias de una busqueda, en el orden del documento.
       opciones: { mayus: distinguir mayusculas, palabra: palabra completa } */
    buscarTexto(consulta, opciones) {
      const re = construirBusqueda(consulta, opciones || {});
      if (!re) return [];
      const salida = [];
      const porRef = {};
      this.camposTexto().forEach((campo, indice) => {
        const texto = String(campo.get());
        coincidenciasEn(texto, re).forEach(([inicio, fin]) => {
          const n = porRef[campo.ref] = (porRef[campo.ref] === undefined ? 0 : porRef[campo.ref] + 1);
          salida.push({ campo: indice, ref: campo.ref, sel: campo.sel, n: n, inicio: inicio, fin: fin,
            texto: texto, donde: campo.donde,
            antes: texto.slice(Math.max(0, inicio - 24), inicio), coincide: texto.slice(inicio, fin), despues: texto.slice(fin, fin + 24) });
        });
      });
      return salida;
    }

    /* Reemplaza una coincidencia de buscarTexto. */
    reemplazarUna(c, nuevo) {
      return this.cambiar(() => {
        const campo = this.camposTexto()[c.campo];
        if (!campo || String(campo.get()) !== c.texto) throw new Error("El texto cambió; vuelve a buscar.");
        campo.set(c.texto.slice(0, c.inicio) + nuevo + c.texto.slice(c.fin));
      });
    }

    /* Reemplaza todas las coincidencias en un solo cambio (un solo Deshacer). Devuelve cuantas. */
    reemplazarTodas(consulta, nuevo, opciones) {
      const re = construirBusqueda(consulta, opciones || {});
      let total = 0;
      if (!re) return 0;
      this.cambiar(() => {
        this.camposTexto().forEach((campo) => {
          const texto = String(campo.get());
          const hallados = coincidenciasEn(texto, re);
          if (!hallados.length) return;
          let salida = "", desde = 0;
          hallados.forEach(([i, f]) => { salida += texto.slice(desde, i) + nuevo; desde = f; });
          campo.set(salida + texto.slice(desde));
          total += hallados.length;
        });
      });
      return total;
    }

    reescribirEnlaces(nodo, viejo, nuevo) {
      const de = "](#" + viejo + ")", a = "](#" + nuevo + ")";
      if (Array.isArray(nodo)) {
        nodo.forEach((x, i) => { if (typeof x === "string") nodo[i] = x.split(de).join(a); else this.reescribirEnlaces(x, viejo, nuevo); });
      } else if (nodo && typeof nodo === "object") {
        Object.keys(nodo).forEach((k) => {
          if (typeof nodo[k] === "string") nodo[k] = nodo[k].split(de).join(a); else this.reescribirEnlaces(nodo[k], viejo, nuevo);
        });
      }
    }

    quitarSeccion(id) {
      return this.cambiar(() => {
        const r = this.buscar(id);
        const ids = this.idsDe(r.sec);
        r.lista.splice(r.indice, 1);
        const retirados = new Set(this.doc.ids_retirados || []);
        ids.forEach((i) => { if (this.esFijo(i)) retirados.add(i); });   // solo los ya publicados
        if (retirados.size) this.doc.ids_retirados = Array.from(retirados);
      });
    }

    duplicarSeccion(id) {
      let nuevoId = null;
      this.cambiar(() => {
        const r = this.buscar(id);
        const reservados = new Set();
        const clonar = (s) => {
          const c = JSON.parse(JSON.stringify(s));
          const reasignar = (x) => {
            x.id = this.idUnico(x.id + "-copia", null, reservados);
            reservados.add(x.id);
            (x.secciones || []).forEach(reasignar);
          };
          reasignar(c);
          return c;
        };
        const copia = clonar(r.sec);
        copia.titulo = r.sec.titulo + " (copia)";
        r.lista.splice(r.indice + 1, 0, copia);
        nuevoId = copia.id;
      });
      return nuevoId;
    }

    /* dir: "subir" (pasa a ser hermana de su padre) o "bajar" (pasa a ser hija de la anterior). */
    motivoNoNivel(id, dir) {
      const r = this.buscar(id);
      if (!r) return "No se encontró la sección.";
      if (dir === "subir") {
        return r.padre ? null : "Ya está en el primer nivel.";
      }
      if (r.indice === 0) return "No hay una sección anterior en el mismo nivel.";
      return this.motivoNoMover(id, r.lista[r.indice - 1].id, "dentro");
    }

    cambiarNivel(id, dir) {
      const r = this.buscar(id);
      const motivo = this.motivoNoNivel(id, dir);
      if (motivo) throw new Error(motivo);
      if (dir === "subir") return this.moverSeccion(id, r.padre.id, "despues");
      return this.moverSeccion(id, r.lista[r.indice - 1].id, "dentro");
    }

    /* Indicadores de una seccion: "opcional", "anexo" y "sin_numeracion_hijas". */
    marcarSeccion(id, campo, valor) {
      return this.cambiar(() => {
        const r = this.buscar(id);
        if (campo === "anexo" && r.nivel !== 1) throw new Error("Solo el primer nivel puede ser anexo.");
        if (campo === "sin_numeracion_hijas" && r.nivel !== 1) throw new Error("Solo el primer nivel puede tener subsecciones sin numeración.");
        if (valor) r.sec[campo] = true; else delete r.sec[campo];
      });
    }

    /* ---------- bloques de texto ---------- */
    bloqueDe(sid, bid) {
      const r = this.buscar(sid);
      if (!r) return null;
      const bloques = r.sec.bloques || (r.sec.bloques = []);
      const indice = bloques.findIndex((b) => b.id === bid);
      return indice < 0 ? null : { sec: r.sec, bloques: bloques, indice: indice, bloque: bloques[indice] };
    }

    /* Siguiente id de bloque. El contador de la seccion (siguiente_bloque) solo sube: un id
       que se borro no vuelve a usarse. */
    idBloqueNuevo(sec, reservados) {
      return this.siguienteId(sec, "siguiente_bloque", "b", sec.bloques || [], reservados);
    }

    /* indice null: al final de los bloques de la seccion. Devuelve el id del bloque. */
    agregarBloque(sid, indice, tipo) {
      if (!TEXTOS_NUEVOS[tipo]) throw new Error("Ese tipo de bloque todavía no se puede agregar.");
      let nuevoId = null;
      this.cambiar(() => {
        const r = this.buscar(sid);
        if (!r) throw new Error("No se encontró la sección de destino.");
        if (!r.sec.bloques) r.sec.bloques = [];
        nuevoId = this.idBloqueNuevo(r.sec);
        const i = indice === null || indice === undefined ? r.sec.bloques.length : indice;
        r.sec.bloques.splice(i, 0, { tipo: tipo, id: nuevoId, texto: TEXTOS_NUEVOS[tipo] });
      });
      return nuevoId;
    }

    /* Devuelve el id del bloque despues de moverlo (cambia solo si choca con otro del destino). */
    moverBloque(sid, bid, sidDestino, indice) {
      let idFinal = bid;
      this.cambiar(() => {
        const o = this.bloqueDe(sid, bid);
        const d = this.buscar(sidDestino);
        if (!o || !d) throw new Error("No se encontró el bloque o su destino.");
        if (!d.sec.bloques) d.sec.bloques = [];
        let i = indice === null || indice === undefined ? d.sec.bloques.length : indice;
        if (o.bloques === d.sec.bloques && o.indice < i) i--;      // al quitarlo, los de abajo suben
        o.bloques.splice(o.indice, 1);
        if (d.sec.bloques.some((b) => b.id === o.bloque.id)) o.bloque.id = this.idBloqueNuevo(d.sec);
        else this.subirContador(d.sec, "siguiente_bloque", "b", o.bloque.id);
        idFinal = o.bloque.id;
        d.sec.bloques.splice(i, 0, o.bloque);
      });
      return idFinal;
    }

    quitarBloque(sid, bid) {
      return this.cambiar(() => {
        const o = this.bloqueDe(sid, bid);
        if (!o) throw new Error("No se encontró el bloque.");
        o.bloques.splice(o.indice, 1);
      });
    }

    duplicarBloque(sid, bid) {
      let nuevoId = null;
      this.cambiar(() => {
        const o = this.bloqueDe(sid, bid);
        const copia = JSON.parse(JSON.stringify(o.bloque));
        copia.id = this.idBloqueNuevo(o.sec);
        if (copia.filas) {
          copia.filas.forEach((f, i) => { f.id = "f" + (i + 1); });
          copia.siguiente_fila = copia.filas.length + 1;
        }
        o.bloques.splice(o.indice + 1, 0, copia);
        nuevoId = copia.id;
      });
      return nuevoId;
    }

    textoBloque(sid, bid, texto) {
      return this.cambiar(() => {
        const o = this.bloqueDe(sid, bid);
        if (!o || typeof o.bloque.texto !== "string") throw new Error("Este bloque no tiene texto.");
        o.bloque.texto = texto;
      });
    }

    /* Cambia entre los tipos de texto (parrafo, nota, nota destacada y etiqueta). */
    tipoBloque(sid, bid, tipo) {
      return this.cambiar(() => {
        const o = this.bloqueDe(sid, bid);
        if (!TEXTOS_NUEVOS[tipo] || typeof o.bloque.texto !== "string") throw new Error("No se puede cambiar a ese tipo.");
        o.bloque.tipo = tipo;
        if (tipo === "etiqueta") delete o.bloque.con_siguiente;     // las etiquetas siempre van con el siguiente
      });
    }

    conSiguiente(sid, bid, valor) {
      return this.cambiar(() => {
        const o = this.bloqueDe(sid, bid);
        if (valor) o.bloque.con_siguiente = true; else delete o.bloque.con_siguiente;
      });
    }

    /* ---------- tablas ---------- */
    tablaDe(sid, bid) {
      const o = this.bloqueDe(sid, bid);
      if (!o || o.bloque.tipo !== "tabla") throw new Error("No se encontró la tabla.");
      return o.bloque;
    }

    /* Id nuevo con prefijo (b, f o c) y numero que solo sube: el contador vive en el dueno
       (seccion o tabla) bajo el nombre `campo`. Sin contador, empieza en el maximo actual + 1. */
    siguienteId(dueno, campo, prefijo, lista, reservados) {
      const usados = new Set(lista.map((x) => x.id));
      if (reservados) reservados.forEach((i) => usados.add(i));
      let n = Number.isInteger(dueno[campo]) && dueno[campo] > 0 ? dueno[campo] : 1;
      lista.forEach((x) => { const m = new RegExp("^" + prefijo + "(\\d+)$").exec(x.id); if (m) n = Math.max(n, Number(m[1]) + 1); });
      while (usados.has(prefijo + n)) n++;
      dueno[campo] = n + 1;
      return prefijo + n;
    }

    /* Un id que llega de fuera (un bloque movido) tambien sube el contador del destino. */
    subirContador(dueno, campo, prefijo, id) {
      const m = new RegExp("^" + prefijo + "(\\d+)$").exec(id);
      if (m && !(dueno[campo] > Number(m[1]))) dueno[campo] = Number(m[1]) + 1;
    }

    /* Reparte los anchos en proporcion para que sumen 150 mm (a medio milimetro). */
    repartirAnchos(columnas) {
      if (!columnas.length) return;
      const suma = columnas.reduce((a, c) => a + Number(c.ancho_mm || 0), 0);
      let a = columnas.map((c) => (suma > 0 ? Number(c.ancho_mm || 0) * 150 / suma : 150 / columnas.length));
      a = a.map((x) => Math.max(5, Math.round(x * 2) / 2));
      const resto = Math.round((150 - a.reduce((x, y) => x + y, 0)) * 2) / 2;
      const i = a.indexOf(Math.max.apply(null, a));
      a[i] = Math.round((a[i] + resto) * 2) / 2;
      columnas.forEach((c, k) => { c.ancho_mm = a[k]; });
    }

    sumaAnchos(sid, bid) {
      return this.tablaDe(sid, bid).columnas.reduce((a, c) => a + Number(c.ancho_mm || 0), 0);
    }

    agregarTabla(sid, indice) {
      let nuevoId = null;
      this.cambiar(() => {
        const r = this.buscar(sid);
        if (!r) throw new Error("No se encontró la sección de destino.");
        if (!r.sec.bloques) r.sec.bloques = [];
        nuevoId = this.idBloqueNuevo(r.sec);
        const i = indice === null || indice === undefined ? r.sec.bloques.length : indice;
        r.sec.bloques.splice(i, 0, {
          tipo: "tabla", id: nuevoId, clase: "estado",
          columnas: [1, 2, 3].map((n) => ({ id: "c" + n, titulo: "Columna " + n, ancho_mm: 50, tipo: "texto" })),
          filas: [{ id: "f1", celdas: {} }], siguiente_fila: 2, siguiente_columna: 4 });
      });
      return nuevoId;
    }

    tablaClase(sid, bid, clase) {
      return this.cambiar(() => {
        const t = this.tablaDe(sid, bid);
        t.clase = clase;
        if (clase === "registro") { if (!t.nuevas_filas) t.nuevas_filas = "abajo"; } else delete t.nuevas_filas;
      });
    }

    tablaNuevasFilas(sid, bid, valor) {
      return this.cambiar(() => {
        const t = this.tablaDe(sid, bid);
        if (t.clase !== "registro") throw new Error("Solo las tablas de registro tienen esta propiedad.");
        t.nuevas_filas = valor === "arriba" ? "arriba" : "abajo";
      });
    }

    /* ---- columnas ---- */
    columnaDe(sid, bid, cid) {
      const t = this.tablaDe(sid, bid);
      const i = t.columnas.findIndex((c) => c.id === cid);
      if (i < 0) throw new Error("No se encontró la columna.");
      return { t: t, i: i, c: t.columnas[i] };
    }

    agregarColumna(sid, bid, indice) {
      let nuevoId = null;
      this.cambiar(() => {
        const t = this.tablaDe(sid, bid);
        nuevoId = this.siguienteId(t, "siguiente_columna", "c", t.columnas);
        const i = indice === null || indice === undefined ? t.columnas.length : indice;
        t.columnas.splice(i, 0, { id: nuevoId, titulo: "Columna " + (t.columnas.length + 1), ancho_mm: 20, tipo: "texto" });
        this.repartirAnchos(t.columnas);
      });
      return nuevoId;
    }

    contenidoColumna(sid, bid, cid) {
      const t = this.tablaDe(sid, bid);
      return t.filas.filter((f) => {
        const v = f.celdas && f.celdas[cid];
        return v !== undefined && v !== null && (typeof v === "string" ? v !== "" : true);
      }).length;
    }

    quitarColumna(sid, bid, cid) {
      return this.cambiar(() => {
        const { t, i } = this.columnaDe(sid, bid, cid);
        if (t.columnas.length === 1) throw new Error("Una tabla necesita al menos una columna.");
        t.columnas.splice(i, 1);
        t.filas.forEach((f) => { if (f.celdas) delete f.celdas[cid]; });
        this.repartirAnchos(t.columnas);
      });
    }

    moverColumna(sid, bid, cid, dir) {
      return this.cambiar(() => {
        const { t, i } = this.columnaDe(sid, bid, cid);
        const j = i + dir;
        if (j < 0 || j >= t.columnas.length) throw new Error("La columna ya está en ese extremo.");
        const c = t.columnas[i];
        t.columnas[i] = t.columnas[j];
        t.columnas[j] = c;
      });
    }

    /* Ancho minimo de una columna: la palabra mas larga de su cabecera (con el relleno de la celda),
       a medio milimetro hacia arriba; con la cabecera vacia o sin medidor, ANCHO_MINIMO. */
    anchoMinimo(sid, bid, cid) {
      this.columnaDe(sid, bid, cid);
      const medido = this.medidor ? Number(this.medidor.minimo(sid, bid, cid)) || 0 : 0;
      return Math.max(ANCHO_MINIMO, Math.ceil(medido * 2 - 0.001) / 2);
    }

    /* campo: "titulo", "tipo" o "ancho_mm" (el ancho no reparte: la suma se avisa y se ajusta aparte) */
    propiedadColumna(sid, bid, cid, campo, valor) {
      return this.cambiar(() => {
        const { c } = this.columnaDe(sid, bid, cid);
        if (campo === "ancho_mm") {
          const n = Number(valor);
          if (!(n > 0)) throw new Error("El ancho debe ser mayor que 0 mm.");
          const minimo = this.anchoMinimo(sid, bid, cid);
          if (n < minimo) throw new Error("El ancho mínimo de esta columna es " + String(minimo).replace(".", ",") + " mm: lo que mide la palabra más larga de su cabecera.");
          c.ancho_mm = n;
        } else if (campo === "tipo") {
          if (!["texto", "identificador", "estado"].includes(valor)) throw new Error("Tipo de columna no válido.");
          c.tipo = valor;
        } else {
          c.titulo = valor;
        }
      });
    }

    ajustarAnchos(sid, bid) {
      return this.cambiar(() => this.repartirAnchos(this.tablaDe(sid, bid).columnas));
    }

    /* Las columnas cids se reparten el ancho que ya suman en proporcion a lo que necesita su contenido
       (cabecera y celdas, segun el medidor). Las demas no cambian y la suma de la tabla tampoco. Ninguna
       baja de su ancho minimo; los anchos van a medio milimetro. */
    autoajustarColumnas(sid, bid, cids) {
      return this.cambiar(() => {
        const cols = cids.map((id) => this.columnaDe(sid, bid, id).c);
        if (cols.length < 2) throw new Error("Selecciona dos o más columnas para autoajustar.");
        if (!this.medidor) throw new Error("No se puede medir el contenido de las columnas.");
        const total = cols.reduce((a, c) => a + Number(c.ancho_mm), 0);
        const minimos = cols.map((c) => this.anchoMinimo(sid, bid, c.id));
        const sumaMin = minimos.reduce((a, x) => a + x, 0);
        if (sumaMin > total + 0.001) throw new Error("Las columnas seleccionadas no caben: necesitan " + sumaMin + " mm y suman " + total + " mm.");
        const necesita = cols.map((c, i) => Math.max(minimos[i], Number(this.medidor.contenido(sid, bid, c.id)) || 0));
        let libres = cols.map((c, i) => i);
        let resto = total;
        const ancho = [];
        while (libres.length) {
          const suma = libres.reduce((a, i) => a + necesita[i], 0);
          const bajas = libres.filter((i) => resto * necesita[i] / suma < minimos[i]);
          if (!bajas.length) { libres.forEach((i) => { ancho[i] = resto * necesita[i] / suma; }); break; }
          bajas.forEach((i) => { ancho[i] = minimos[i]; resto -= minimos[i]; });
          libres = libres.filter((i) => !bajas.includes(i));
        }
        const medios = ancho.map((x, i) => Math.max(minimos[i], Math.round(x * 2) / 2));
        const dif = Math.round((total - medios.reduce((a, x) => a + x, 0)) * 10000) / 10000;
        const mayor = medios.indexOf(Math.max.apply(null, medios));
        medios[mayor] = Math.round((medios[mayor] + dif) * 10000) / 10000;
        cols.forEach((c, i) => { c.ancho_mm = medios[i]; });
      });
    }

    /* ---- filas ---- */
    filaDe(sid, bid, fid) {
      const t = this.tablaDe(sid, bid);
      const i = t.filas.findIndex((f) => f.id === fid);
      if (i < 0) throw new Error("No se encontró la fila.");
      return { t: t, i: i, f: t.filas[i] };
    }

    /* indice null: segun la tabla (de registro con filas nuevas arriba: al principio; si no, al final) */
    agregarFila(sid, bid, indice) {
      let nuevoId = null;
      this.cambiar(() => {
        const t = this.tablaDe(sid, bid);
        nuevoId = this.siguienteId(t, "siguiente_fila", "f", t.filas);
        let i = indice;
        if (i === null || i === undefined) i = (t.clase === "registro" && t.nuevas_filas === "arriba") ? 0 : t.filas.length;
        t.filas.splice(i, 0, { id: nuevoId, celdas: {} });
      });
      return nuevoId;
    }

    quitarFila(sid, bid, fid) {
      return this.cambiar(() => { const { t, i } = this.filaDe(sid, bid, fid); t.filas.splice(i, 1); });
    }

    moverFila(sid, bid, fid, dir) {
      return this.cambiar(() => {
        const { t, i } = this.filaDe(sid, bid, fid);
        const j = i + dir;
        if (j < 0 || j >= t.filas.length) throw new Error("La fila ya está en ese extremo.");
        const f = t.filas[i];
        t.filas[i] = t.filas[j];
        t.filas[j] = f;
      });
    }

    /* ---- redimensionar (arrastre del borde entre dos columnas) ---- */
    /* La columna cid pasa a medir `ancho` mm y la siguiente cede o recibe la diferencia, asi la
       tabla sigue sumando lo mismo. Se redondea a 0,5 mm y ninguna baja de su ancho minimo. */
    redimensionarColumna(sid, bid, cid, ancho) {
      return this.cambiar(() => {
        const { t, i } = this.columnaDe(sid, bid, cid);
        if (i + 1 >= t.columnas.length) throw new Error("La última columna no tiene una vecina a la derecha.");
        const a = t.columnas[i], b = t.columnas[i + 1];
        const total = Number(a.ancho_mm) + Number(b.ancho_mm);
        const minA = this.anchoMinimo(sid, bid, a.id), minB = this.anchoMinimo(sid, bid, b.id);
        if (total < minA + minB) throw new Error("Las dos columnas son demasiado angostas.");
        const nuevo = Math.max(minA, Math.min(Math.round(Number(ancho) * 2) / 2, total - minB));
        a.ancho_mm = nuevo;
        b.ancho_mm = Math.round((total - nuevo) * 10000) / 10000;
      });
    }

    /* ---- celdas ---- */
    valorCelda(sid, bid, fid, cid) {
      const { f } = this.filaDe(sid, bid, fid);
      const v = f.celdas ? f.celdas[cid] : undefined;
      if (v && typeof v === "object") return { texto: v.texto || "", color: v.color || "", tipo: v.tipo || "" };
      return { texto: v === undefined || v === null ? "" : String(v), color: "", tipo: "" };
    }

    /* Tipo con el que se trata una celda: el suyo, o el de su columna. */
    tipoEfectivo(sid, bid, fid, cid) {
      return this.valorCelda(sid, bid, fid, cid).tipo || this.columnaDe(sid, bid, cid).c.tipo;
    }

    /* Guarda una celda: texto simple si no tiene nada mas; objeto si lleva color o tipo propio. */
    guardarCelda(f, cid, v) {
      if (!f.celdas) f.celdas = {};
      if (!v.color && !v.tipo) { f.celdas[cid] = v.texto; return; }
      const o = { texto: v.texto };
      if (v.color) o.color = v.color;
      if (v.tipo) o.tipo = v.tipo;
      f.celdas[cid] = o;
    }

    celdaCambiar(sid, bid, fid, cid, aplicar) {
      return this.cambiar(() => {
        const { f } = this.filaDe(sid, bid, fid);
        this.columnaDe(sid, bid, cid);
        const v = this.valorCelda(sid, bid, fid, cid);
        aplicar(v);
        this.guardarCelda(f, cid, v);
      });
    }

    celdaTexto(sid, bid, fid, cid, texto) { return this.celdaCambiar(sid, bid, fid, cid, (v) => { v.texto = texto; }); }

    /* Cambia la primera linea (el estado elegido en la lista) y deja el resto del texto. */
    celdaPrimeraLinea(sid, bid, fid, cid, linea) {
      return this.celdaCambiar(sid, bid, fid, cid, (v) => {
        const partes = v.texto.split("\n");
        partes[0] = linea;
        v.texto = partes.join("\n");
      });
    }

    /* campo: "color" (ninguno, amarillo, gris o "" para automatico) o "tipo" (texto,
       identificador, estado o "" para el de la columna) */
    celdaPropiedad(sid, bid, fid, cid, campo, valor) {
      if (campo === "color" && !["", "ninguno", "amarillo", "gris"].includes(valor)) throw new Error("Color no válido.");
      if (campo === "tipo" && !["", "texto", "identificador", "estado"].includes(valor)) throw new Error("Tipo de celda no válido.");
      if (campo !== "color" && campo !== "tipo") throw new Error("Propiedad de celda no válida.");
      return this.celdaCambiar(sid, bid, fid, cid, (v) => { v[campo] = valor; });
    }

    /* ---- rangos, copiar y pegar ---- */
    /* Rectangulo entre dos celdas: ids de filas y de columnas, en el orden de la tabla. */
    rangoCeldas(sid, bid, desde, hasta) {
      const t = this.tablaDe(sid, bid);
      const pos = (lista, id, msg) => { const i = lista.findIndex((x) => x.id === id); if (i < 0) throw new Error(msg); return i; };
      const f0 = pos(t.filas, desde.fid, "No se encontró la fila."), f1 = pos(t.filas, hasta.fid, "No se encontró la fila.");
      const c0 = pos(t.columnas, desde.cid, "No se encontró la columna."), c1 = pos(t.columnas, hasta.cid, "No se encontró la columna.");
      return {
        filas: t.filas.slice(Math.min(f0, f1), Math.max(f0, f1) + 1).map((f) => f.id),
        columnas: t.columnas.slice(Math.min(c0, c1), Math.max(c0, c1) + 1).map((c) => c.id),
      };
    }

    /* Columnas entre dos encabezados (ids, en el orden de la tabla). */
    rangoColumnas(sid, bid, desde, hasta) {
      const cols = this.tablaDe(sid, bid).columnas;
      const i = this.columnaDe(sid, bid, desde).i, j = this.columnaDe(sid, bid, hasta).i;
      return cols.slice(Math.min(i, j), Math.max(i, j) + 1).map((c) => c.id);
    }

    /* Todo lo de cada celda del rectangulo: texto, tipo con el que se trata (el suyo o el de su columna)
       y color fijo ("" si es automatico). Matriz de filas. */
    copiarCeldas(sid, bid, desde, hasta) {
      const r = this.rangoCeldas(sid, bid, desde, hasta);
      return r.filas.map((fid) => r.columnas.map((cid) => {
        const v = this.valorCelda(sid, bid, fid, cid);
        return { texto: v.texto, tipo: v.tipo || this.columnaDe(sid, bid, cid).c.tipo, color: v.color };
      }));
    }

    /* Pega la matriz a partir de la celda (fid, cid): agrega las filas que falten al final y descarta
       las columnas que no caben. Un solo cambio. Devuelve { desde, hasta, filasNuevas, columnasDescartadas }. */
    pegarCeldas(sid, bid, fid, cid, matriz) {
      let salida = null;
      this.cambiar(() => {
        if (!matriz || !matriz.length || !matriz[0].length) throw new Error("No hay celdas copiadas.");
        const t = this.tablaDe(sid, bid);
        const i0 = this.filaDe(sid, bid, fid).i, j0 = this.columnaDe(sid, bid, cid).i;
        const ancho = Math.max.apply(null, matriz.map((f) => f.length));
        const cabenCols = Math.min(ancho, t.columnas.length - j0);
        const filasNuevas = Math.max(0, i0 + matriz.length - t.filas.length);
        for (let k = 0; k < filasNuevas; k++) {
          t.filas.push({ id: this.siguienteId(t, "siguiente_fila", "f", t.filas), celdas: {} });
        }
        matriz.forEach((fila, a) => {
          const f = t.filas[i0 + a];
          fila.slice(0, cabenCols).forEach((c, b) => {
            const col = t.columnas[j0 + b];
            this.guardarCelda(f, col.id, { texto: c.texto, tipo: c.tipo === col.tipo ? "" : c.tipo, color: c.color || "" });
          });
        });
        salida = { desde: { fid: t.filas[i0].id, cid: t.columnas[j0].id },
                   hasta: { fid: t.filas[i0 + matriz.length - 1].id, cid: t.columnas[j0 + cabenCols - 1].id },
                   filasNuevas: filasNuevas, columnasDescartadas: ancho - cabenCols };
      });
      return salida;
    }

    /* Deja sin texto las celdas del rectangulo (conservan su tipo y su color). */
    vaciarCeldas(sid, bid, desde, hasta) {
      return this.cambiar(() => {
        const r = this.rangoCeldas(sid, bid, desde, hasta);
        r.filas.forEach((fid) => r.columnas.forEach((cid) => {
          const { f } = this.filaDe(sid, bid, fid);
          const v = this.valorCelda(sid, bid, fid, cid);
          v.texto = "";
          this.guardarCelda(f, cid, v);
        }));
      });
    }

    /* ---------- imagenes ---------- */
    imagenDe(sid, bid) {
      const o = this.bloqueDe(sid, bid);
      if (!o || o.bloque.tipo !== "imagen") throw new Error("No se encontró la imagen.");
      return o.bloque;
    }

    /* Bloque de imagen sin archivo: se dibuja el recuadro punteado con su descripcion y su alto. */
    agregarImagen(sid, indice, archivo, altoSugerido) {
      let nuevoId = null;
      this.cambiar(() => {
        const r = this.buscar(sid);
        if (!r) throw new Error("No se encontró la sección de destino.");
        if (!r.sec.bloques) r.sec.bloques = [];
        nuevoId = this.idBloqueNuevo(r.sec);
        const i = indice === null || indice === undefined ? r.sec.bloques.length : indice;
        const b = { tipo: "imagen", id: nuevoId, alto_mm: ALTO_IMAGEN, descripcion: ["Imagen pendiente"] };
        if (archivo) {                       // con imagen: el alto sale de su proporcion y todo queda en un solo cambio
          b.archivo = archivo;
          b.descripcion = [];
          if (altoSugerido > 0) b.alto_mm = Math.min(ALTO_UTIL, altoSugerido);
        }
        r.sec.bloques.splice(i, 0, b);
      });
      return nuevoId;
    }

    /* Asigna el archivo de la imagen ("" la quita). Si el bloque no tenia imagen toma el alto
       sugerido (el que da 150 mm de ancho); si ya tenia, conserva su alto. */
    imagenArchivo(sid, bid, archivo, altoSugerido) {
      return this.cambiar(() => {
        const b = this.imagenDe(sid, bid);
        if (!archivo) { delete b.archivo; return; }
        if (!b.archivo && altoSugerido > 0) b.alto_mm = Math.min(ALTO_UTIL, altoSugerido);
        b.archivo = archivo;
      });
    }

    /* campo: "alto_mm" (numero), "descripcion" (lista de lineas) o "fuente_drawio" (texto; vacio la quita) */
    imagenCampo(sid, bid, campo, valor) {
      return this.cambiar(() => {
        const b = this.imagenDe(sid, bid);
        if (campo === "alto_mm") {
          const n = Number(valor);
          if (!(n > 0) || n > ALTO_UTIL) throw new Error("El alto debe estar entre 0 y " + ALTO_UTIL + " mm.");
          b.alto_mm = n;
        } else if (campo === "descripcion") {
          b.descripcion = valor.map((x) => String(x).trim()).filter((x) => x !== "");
        } else if (campo === "fuente_drawio") {
          const t = String(valor).trim();
          if (t) b.fuente_drawio = t; else delete b.fuente_drawio;
        } else {
          throw new Error("Propiedad de imagen no válida.");
        }
      });
    }

    /* ---------- portada ---------- */
    camposPortada() { return this.doc.portada || (this.doc.portada = []); }

    portadaCampo(i) {
      const c = this.camposPortada()[i];
      if (!c) throw new Error("No se encontró el campo de la portada.");
      return c;
    }

    portadaAgregar() {
      this.cambiar(() => { this.camposPortada().push({ etiqueta: "Nuevo campo", valor: "" }); });
      return this.camposPortada().length - 1;
    }

    /* La version y la fecha (campos automaticos) no se editan ni se quitan; si se pueden ordenar. */
    portadaEditar(i, campo, valor) {
      return this.cambiar(() => {
        const c = this.portadaCampo(i);
        if (c.automatico) throw new Error("La versión y la fecha se calculan solas y no se editan.");
        if (campo === "etiqueta") {
          if (!String(valor).trim()) throw new Error("El campo necesita una etiqueta.");
          c.etiqueta = String(valor).trim();
        } else if (campo === "valor") {
          c.valor = String(valor);
        } else {
          throw new Error("Propiedad de portada no válida.");
        }
      });
    }

    portadaQuitar(i) {
      return this.cambiar(() => {
        if (this.portadaCampo(i).automatico) throw new Error("La versión y la fecha no se quitan.");
        this.camposPortada().splice(i, 1);
      });
    }

    portadaMover(i, dir) {
      return this.cambiar(() => {
        const lista = this.camposPortada();
        this.portadaCampo(i);
        const j = i + dir;
        if (j < 0 || j >= lista.length) throw new Error("El campo ya está en ese extremo.");
        const c = lista[i];
        lista[i] = lista[j];
        lista[j] = c;
      });
    }

    /* ---------- lista de estados ---------- */
    /* Recorre las celdas de todas las tablas: fn(fila, columna, valor) con valor = { texto, color, tipo }. */
    recorrerCeldas(fn) {
      const secciones = (lista) => lista.forEach((s) => {
        (s.bloques || []).filter((b) => b.tipo === "tabla").forEach((t) => {
          t.filas.forEach((f) => t.columnas.forEach((c) => {
            const v = f.celdas ? f.celdas[c.id] : undefined;
            const valor = v && typeof v === "object"
              ? { texto: v.texto || "", color: v.color || "", tipo: v.tipo || "" }
              : { texto: v === undefined || v === null ? "" : String(v), color: "", tipo: "" };
            fn(f, c, valor);
          }));
        });
        secciones(s.secciones || []);
      });
      secciones(this.doc.secciones);
    }

    /* Cuantas celdas de estado usan ese texto (cuenta la primera linea). */
    usoEstado(texto) {
      let n = 0;
      this.recorrerCeldas((f, c, v) => {
        if ((v.tipo || c.tipo) === "estado" && v.texto.split("\n")[0].trim() === texto) n++;
      });
      return n;
    }

    listaEstados() { return this.doc.estados || (this.doc.estados = []); }

    estadoDe(i) {
      const e = this.listaEstados()[i];
      if (!e) throw new Error("No se encontró el estado.");
      return e;
    }

    estadoAgregar() {
      this.cambiar(() => {
        const usados = new Set(this.listaEstados().map((e) => e.texto));
        let texto = "Nuevo estado", n = 2;
        while (usados.has(texto)) texto = "Nuevo estado " + n++;
        this.listaEstados().push({ texto: texto, color: "ninguno" });
      });
      return this.listaEstados().length - 1;
    }

    estadoColor(i, color) {
      if (!["ninguno", "amarillo", "gris"].includes(color)) throw new Error("Color no válido.");
      return this.cambiar(() => { this.estadoDe(i).color = color; });
    }

    /* Cambia el texto del estado y el de las celdas que lo usan (solo su primera linea). */
    estadoRenombrar(i, nuevo) {
      nuevo = String(nuevo).trim();
      return this.cambiar(() => {
        const e = this.estadoDe(i);
        if (!nuevo) throw new Error("El estado necesita un texto.");
        if (nuevo.includes("\n")) throw new Error("El estado va en una sola línea.");
        if (this.listaEstados().some((x, k) => k !== i && x.texto === nuevo)) throw new Error("Ya existe un estado con ese texto.");
        const viejo = e.texto;
        e.texto = nuevo;
        const secciones = (lista) => lista.forEach((s) => {
          (s.bloques || []).filter((b) => b.tipo === "tabla").forEach((t) => {
            t.filas.forEach((f) => t.columnas.forEach((c) => {
              const v = this.valorDeCelda(f, c.id);
              if ((v.tipo || c.tipo) === "estado" && v.texto.split("\n")[0].trim() === viejo) {
                const partes = v.texto.split("\n");
                partes[0] = nuevo;
                v.texto = partes.join("\n");
                this.guardarCelda(f, c.id, v);
              }
            }));
          });
          secciones(s.secciones || []);
        });
        secciones(this.doc.secciones);
      });
    }

    valorDeCelda(f, cid) {
      const v = f.celdas ? f.celdas[cid] : undefined;
      if (v && typeof v === "object") return { texto: v.texto || "", color: v.color || "", tipo: v.tipo || "" };
      return { texto: v === undefined || v === null ? "" : String(v), color: "", tipo: "" };
    }

    estadoQuitar(i) {
      return this.cambiar(() => { this.estadoDe(i); this.listaEstados().splice(i, 1); });
    }
  }

  const api = { Modelo: Modelo, slug: slug, construirBusqueda: construirBusqueda, MAX_NIVEL: MAX_NIVEL, TEXTOS_NUEVOS: TEXTOS_NUEVOS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (raiz.Folium = raiz.Folium || {}).Modelo = Modelo, raiz.Folium.slug = slug, raiz.Folium.construirBusqueda = construirBusqueda;
})(typeof window !== "undefined" ? window : globalThis);
