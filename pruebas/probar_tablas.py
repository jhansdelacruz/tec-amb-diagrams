"""Pruebas de los ajustes de tablas con Edge o Chrome sin pantalla; se omiten si no hay navegador.

Cubren: seleccion de celdas con clic y Mayus+clic (sin arrastre), copiar y pegar entre tablas,
autoajuste de columnas, alto de la fila nueva vacia, barra + de filas, ancho minimo de columna e
indice con titulos de nivel 3. Todos los datos son inventados.
Uso: python pruebas/probar_tablas.py [carpeta_de_capturas]
"""
import shutil
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import aplicacion
import cdp
import documentos
import servidor

IF = "document.getElementById('hoja').contentDocument"
IW = "document.getElementById('hoja').contentWindow"
SID = "zona-de-pruebas"
MAYUS = 8
CAPTURAS = None            # carpeta donde guardar capturas (primer argumento)


@unittest.skipUnless(cdp.buscar_navegador(), "No hay Edge ni Chrome (usa FOLIUM_NAVEGADOR)")
class PruebasTablas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        t = Path(cls.tmp.name)
        (t / "trabajo" / "010_Demo").mkdir(parents=True)
        (t / "proceso").mkdir()
        cls.app = aplicacion.abrir("DEMOAP", t / "trabajo" / "010_Demo", t / "proceso")
        for doc in documentos.DOCUMENTOS:
            shutil.copyfile(RAIZ / "pruebas" / "datos" / (doc + ".json"), cls.app.actual / (doc + ".json"))
        servidor.ESTADO["app"] = cls.app
        cls.http = servidor.crear_servidor(0)
        cls.base = "http://127.0.0.1:%d" % cls.http.server_address[1]
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.nav = cdp.Navegador(1500, 900).__enter__()
        cls.nav.navegar(cls.base + "/")
        cls.nav.esperar("window.Folium && Folium.Editor.modelo() && %s.querySelector('[data-ref^=\"b:\"]')" % IF)
        cls.ev("Folium.Editor.modelo().agregarSeccion('descripcion', 'dentro', 'Zona de pruebas')")
        cls.esperar_hoja()

    @classmethod
    def tearDownClass(cls):
        cls.nav.__exit__(None, None, None)
        cls.http.shutdown()
        cls.http.server_close()
        servidor.ESTADO["app"] = None
        cls.tmp.cleanup()

    # ---------- ayudas ----------
    @classmethod
    def ev(cls, js):
        return cls.nav.evaluar(js)

    @classmethod
    def esperar_hoja(cls):
        time.sleep(1.0)
        cls.nav.esperar("%s.__done" % IW)

    def captura(self, nombre):
        if CAPTURAS:
            Path(CAPTURAS).mkdir(parents=True, exist_ok=True)
            self.nav.captura(Path(CAPTURAS) / nombre)

    def tabla(self, titulos, filas, anchos=None, tipos=None):
        """Crea una tabla en la zona de pruebas con esas cabeceras y filas de texto; devuelve su id."""
        bid = self.ev("Folium.Editor.modelo().agregarTabla(%r, null)" % SID)
        for _ in range(len(titulos) - 3):                    # la tabla nueva trae 3 columnas
            self.ev("Folium.Editor.modelo().agregarColumna(%r, %r, null)" % (SID, bid))
        for cid in ("c3", "c2")[:max(0, 3 - len(titulos))]:
            self.ev("Folium.Editor.modelo().quitarColumna(%r, %r, %r)" % (SID, bid, cid))
        cols = self.ev("Folium.Editor.modelo().tablaDe(%r, %r).columnas.map(c=>c.id)" % (SID, bid))
        for cid, titulo in zip(cols, titulos):
            self.ev("Folium.Editor.modelo().propiedadColumna(%r, %r, %r, 'titulo', %r)" % (SID, bid, cid, titulo))
        for i, fila in enumerate(filas):
            if i > 0:
                self.ev("Folium.Editor.modelo().agregarFila(%r, %r, null)" % (SID, bid))
            for cid, texto in zip(cols, fila):
                if texto:
                    self.ev("Folium.Editor.modelo().celdaTexto(%r, %r, 'f%d', %r, %r)" % (SID, bid, i + 1, cid, texto))
        if tipos:
            for cid, tipo in tipos.items():
                self.ev("Folium.Editor.modelo().propiedadColumna(%r, %r, %r, 'tipo', %r)" % (SID, bid, cid, tipo))
        if anchos:
            for cid, a in zip(cols, anchos):
                self.ev("Folium.Editor.modelo().propiedadColumna(%r, %r, %r, 'ancho_mm', %r)" % (SID, bid, cid, a))
        self.esperar_hoja()
        return bid

    def mostrar(self, bid):
        self.ev("%s.querySelector('table[data-ref=\"b:%s:%s\"]').scrollIntoView({block:'center'})" % (IF, SID, bid))
        time.sleep(0.3)

    def celda(self, bid, fid, cid):
        return 'td[data-ref="c:%s:%s:%s:%s"]' % (SID, bid, fid, cid)

    def cabecera(self, bid, cid):
        return 'th[data-ref="h:%s:%s:%s"]' % (SID, bid, cid)

    def pos(self, selector):
        desfase = "(()=>{const f=document.getElementById('hoja').getBoundingClientRect();return [f.left,f.top];})()"
        r = self.ev("(()=>{const o=%s;const e=%s.querySelector(%r);if(!e)return null;const r=e.getBoundingClientRect();"
                    "return {l:o[0]+r.left,t:o[1]+r.top,w:r.width,h:r.height};})()" % (desfase, IF, selector))
        self.assertIsNotNone(r, selector)
        return r

    def clic(self, selector, mayus=False, dx=0.5, dy=0.5):
        r = self.pos(selector)
        x, y = r["l"] + r["w"] * dx, r["t"] + r["h"] * dy
        extra = {"modifiers": MAYUS} if mayus else {}
        self.nav.raton("mouseMoved", x, y)
        self.nav.raton("mousePressed", x, y, **extra)
        self.nav.raton("mouseReleased", x, y, **extra)
        time.sleep(0.5)

    def seleccion(self):
        return self.ev("JSON.parse(JSON.stringify(Folium.Editor.seleccion))")

    def tabla_datos(self, bid):
        return self.ev("Folium.Editor.modelo().tablaDe(%r, %r)" % (SID, bid))

    def textos(self, bid):
        """Matriz de textos de la tabla segun el modelo."""
        return self.ev("(()=>{const m=Folium.Editor.modelo();const t=m.tablaDe(%r,%r);"
                       "return t.filas.map(f=>t.columnas.map(c=>m.valorCelda(%r,%r,f.id,c.id).texto));})()" % (SID, bid, SID, bid))

    def anchos(self, bid):
        return self.ev("Folium.Editor.modelo().tablaDe(%r, %r).columnas.map(c=>c.ancho_mm)" % (SID, bid))

    def pasos(self):
        return self.ev("Folium.Editor.modelo().antes.length")

    def copiar(self):
        """Ctrl+C: el evento copy con un portapapeles propio; devuelve el texto que quedo en el."""
        return self.ev("(()=>{const dt=new DataTransfer();window.__dt=dt;"
                       "%s.dispatchEvent(new ClipboardEvent('copy',{clipboardData:dt,bubbles:true,cancelable:true}));"
                       "return dt.getData('text/plain');})()" % IF)

    def pegar(self, texto):
        """Ctrl+V con ese texto en el portapapeles (el que dejo copiar)."""
        self.ev("(()=>{const dt=new DataTransfer();dt.setData('text/plain',%r);"
                "%s.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));})()" % (texto, IF))
        self.esperar_hoja()

    # ---------- 1. seleccion, copiar y pegar ----------
    def test_seleccion_con_mayus_clic_y_sin_arrastre(self):
        a = self.tabla(["Nombre", "Tipo", "Estado"], [["uno", "alfa", "x"], ["dos", "beta", "y"], ["tres", "gamma", "z"]])
        otra = self.tabla(["Uno", "Dos"], [["p", "q"]])
        self.mostrar(a)
        self.clic(self.celda(a, "f1", "c1"))
        self.assertEqual(self.seleccion()["fid"], "f1")
        self.assertNotIn("hasta", self.seleccion())
        self.clic(self.celda(a, "f2", "c2"), mayus=True)
        s = self.seleccion()
        self.assertEqual((s["fid"], s["cid"], s["hasta"]), ("f1", "c1", {"fid": "f2", "cid": "c2"}))
        marcadas = self.ev("Array.from(%s.querySelectorAll('.f-rango')).map(e=>e.dataset.ref)" % IF)
        self.assertEqual(sorted(marcadas), sorted("c:%s:%s:%s:%s" % (SID, a, f, c) for f in ("f1", "f2") for c in ("c1", "c2")))
        self.assertEqual(self.ev("%s.querySelectorAll('.f-ancla').length" % IF), 1)
        self.assertIn("4 celdas seleccionadas", self.ev("document.getElementById('props').textContent"))
        self.captura("seleccion_rango.png")
        # Mayus+clic al reves: el rectangulo es el mismo
        self.clic(self.celda(a, "f3", "c3"))
        self.clic(self.celda(a, "f1", "c2"), mayus=True)
        self.assertEqual(self.ev("%s.querySelectorAll('.f-rango').length" % IF), 6)
        # Mayus+clic en otra tabla no amplia el rango: empieza una seleccion nueva
        self.mostrar(otra)
        self.clic(self.celda(otra, "f1", "c1"), mayus=True)
        s = self.seleccion()
        self.assertEqual((s["bid"], s["fid"], s.get("hasta")), (otra, "f1", None))
        # arrastrar sin Mayus no selecciona un rango ni texto
        self.mostrar(a)
        r1, r2 = self.pos(self.celda(a, "f1", "c1")), self.pos(self.celda(a, "f3", "c3"))
        self.nav.raton("mouseMoved", r1["l"] + 10, r1["t"] + 8)
        self.nav.raton("mousePressed", r1["l"] + 10, r1["t"] + 8)
        for i in range(1, 6):
            self.nav.raton("mouseMoved", r1["l"] + 10 + (r2["l"] - r1["l"]) * i / 5, r1["t"] + 8 + (r2["t"] - r1["t"]) * i / 5, buttons=1)
        self.nav.raton("mouseReleased", r2["l"] + 10, r2["t"] + 8)
        time.sleep(0.4)
        self.assertNotIn("hasta", self.seleccion() or {})
        self.assertEqual(self.ev("%s.getSelection().toString()" % IW), "")
        self.assertEqual(self.ev("%s.querySelectorAll('.f-rango').length" % IF), 0)

    def test_copiar_y_pegar_entre_tablas(self):
        origen = self.tabla(["Recurso", "Detalle", "Codigo"],
                            [["bucket", "datos\nsegunda linea", "ab12"], ["cola", "mensajes", "cd34"]],
                            tipos={"c3": "identificador"})
        self.ev("(()=>{const m=Folium.Editor.modelo();m.celdaPropiedad(%r,%r,'f1','c2','color','amarillo');"
                "m.celdaPropiedad(%r,%r,'f2','c1','tipo','estado');m.celdaPropiedad(%r,%r,'f2','c1','color','gris');})()"
                % (SID, origen, SID, origen, SID, origen))
        destino = self.tabla(["A", "B", "C", "D"], [["", "", "", ""], ["", "", "", ""]], tipos={"c2": "identificador"})
        self.mostrar(origen)
        self.clic(self.celda(origen, "f1", "c1"))
        self.clic(self.celda(origen, "f2", "c3"), mayus=True)
        texto = self.copiar()
        self.assertEqual(texto, 'bucket\t"datos\nsegunda linea"\tab12\ncola\tmensajes\tcd34')
        matriz = self.ev("Folium.Editor.celdasCopiadas.matriz")
        self.assertEqual(matriz[0][1], {"texto": "datos\nsegunda linea", "tipo": "texto", "color": "amarillo"})
        self.assertEqual(matriz[0][2], {"texto": "ab12", "tipo": "identificador", "color": ""})
        self.assertEqual(matriz[1][0]["tipo"], "estado")
        self.assertEqual(matriz[1][0]["color"], "gris")
        # pegar en otra tabla: a partir de la celda B de la fila 2; sobran filas (se agregan) y columnas (se descartan)
        self.mostrar(destino)
        self.clic(self.celda(destino, "f2", "c3"))
        pasos = self.pasos()
        self.pegar(texto)
        self.assertEqual(self.pasos(), pasos + 1)                       # un solo paso en deshacer
        self.assertEqual(self.textos(destino), [["", "", "", ""], ["", "", "bucket", "datos\nsegunda linea"], ["", "", "cola", "mensajes"]])
        self.assertIn("descartaron", self.ev("document.getElementById('aviso-flotante').textContent"))
        self.assertIn("1 fila", self.ev("document.getElementById('aviso-flotante').textContent"))
        # tipo y color fijo viajaron con las celdas; el tipo solo se guarda si difiere del de la columna
        celdas = self.tabla_datos(destino)["filas"]
        self.assertEqual(celdas[1]["celdas"]["c3"], "bucket")                                    # texto en columna de texto
        self.assertEqual(celdas[1]["celdas"]["c4"], {"texto": "datos\nsegunda linea", "color": "amarillo"})
        self.assertEqual(celdas[2]["celdas"]["c3"], {"texto": "cola", "tipo": "estado", "color": "gris"})
        # lo pegado queda seleccionado como rango y se ve en la hoja
        s = self.seleccion()
        self.assertEqual((s["fid"], s["cid"], s["hasta"]), ("f2", "c3", {"fid": "f3", "cid": "c4"}))
        self.mostrar(destino)
        self.captura("pegado_entre_tablas.png")
        # Deshacer vuelve de un solo golpe, con las dos filas
        self.ev("Folium.Editor.deshacer()")
        time.sleep(0.5)
        self.assertEqual(self.textos(destino), [["", "", "", ""], ["", "", "", ""]])
        # pegar en la misma tabla: con un rango seleccionado, a partir de su celda de arriba a la izquierda
        self.mostrar(origen)
        self.clic(self.celda(origen, "f2", "c2"))
        self.clic(self.celda(origen, "f2", "c3"), mayus=True)
        self.pegar(texto)
        self.assertEqual(self.textos(origen), [["bucket", "datos\nsegunda linea", "ab12"],
                                               ["cola", "bucket", "datos\nsegunda linea"], ["", "cola", "mensajes"]])
        # una sola celda copiada y pegada en otra
        self.clic(self.celda(origen, "f1", "c1"))
        texto = self.copiar()
        self.assertEqual(texto, "bucket")
        self.clic(self.celda(origen, "f3", "c1"))
        self.pegar(texto)
        self.assertEqual(self.textos(origen)[2], ["bucket", "cola", "mensajes"])

    def test_pegar_con_texto_ajeno_no_hace_nada(self):
        a = self.tabla(["X", "Y"], [["1", "2"]])
        self.mostrar(a)
        self.clic(self.celda(a, "f1", "c1"))
        self.copiar()
        self.clic(self.celda(a, "f1", "c2"))
        pasos = self.pasos()
        self.pegar("otra cosa copiada fuera de Folium")
        self.assertEqual(self.pasos(), pasos)
        self.assertEqual(self.textos(a), [["1", "2"]])

    def test_supr_con_rango_vacia_todas_las_celdas(self):
        a = self.tabla(["X", "Y", "Z"], [["a", "b", "c"], ["d", "e", "f"]])
        self.mostrar(a)
        self.clic(self.celda(a, "f1", "c1"))
        self.clic(self.celda(a, "f2", "c2"), mayus=True)
        pasos = self.pasos()
        self.ev("%s.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}))" % IF)
        time.sleep(0.6)
        self.assertEqual(self.textos(a), [["", "", "c"], ["", "", "f"]])
        self.assertEqual(self.pasos(), pasos + 1)

    # ---------- 2. autoajustar ----------
    def test_autoajustar_columnas_seleccionadas(self):
        t = self.tabla(["Identificador", "Descripcion larga", "Estado", "Notas"],
                       [["ab", "x" * 70, "Estable", ""]], anchos=[40, 50, 30, 30])
        self.mostrar(t)
        self.clic(self.cabecera(t, "c1"))
        self.assertEqual(self.ev("Array.from(document.querySelectorAll('#props button')).filter(b=>b.textContent==='Autoajustar').length"), 0)
        self.clic(self.cabecera(t, "c2"), mayus=True)
        self.assertEqual(self.seleccion()["hasta"], "c2")
        self.assertEqual(self.ev("%s.querySelectorAll('.f-rango').length" % IF), 2)
        antes = self.anchos(t)
        pasos = self.pasos()
        self.ev("Array.from(document.querySelectorAll('#props button')).find(b=>b.textContent==='Autoajustar').click()")
        self.esperar_hoja()
        a = self.anchos(t)
        self.assertEqual(self.pasos(), pasos + 1)
        self.assertEqual(a[2:], antes[2:])                                   # las no seleccionadas no cambian
        self.assertAlmostEqual(a[0] + a[1], antes[0] + antes[1], places=3)   # las seleccionadas suman lo mismo
        self.assertAlmostEqual(sum(a), 150, places=3)
        self.assertGreater(a[1], antes[1])                                   # el texto largo recibe mas
        minimo = self.ev("Folium.Editor.modelo().anchoMinimo(%r, %r, 'c1')" % (SID, t))
        self.assertGreaterEqual(a[0], minimo)
        # ninguna cabecera se sale de su celda
        self.assertTrue(self.ev("Array.from(%s.querySelectorAll('table[data-ref=\"b:%s:%s\"] th')).every(th=>th.scrollWidth<=th.clientWidth+1)"
                                % (IF, SID, t)))
        # Deshacer en un solo paso
        self.ev("Folium.Editor.deshacer()")
        time.sleep(0.5)
        self.assertEqual(self.anchos(t), antes)

    # ---------- 3. fila nueva vacia ----------
    def test_fila_vacia_mide_lo_de_una_linea(self):
        t = self.tabla(["A", "B", "C"], [["uno", "dos", "tres"], ["", "", ""]])
        self.ev("Folium.Editor.modelo().agregarFila(%r, %r, null)" % (SID, t))
        self.esperar_hoja()
        alturas = self.ev("Array.from(%s.querySelectorAll('table[data-ref=\"b:%s:%s\"] tbody tr')).map(r=>r.getBoundingClientRect().height)"
                          % (IF, SID, t))
        self.assertEqual(len(alturas), 3)
        self.assertAlmostEqual(alturas[1], alturas[0], delta=0.5)           # la fila vacia mide como la de una linea
        self.assertAlmostEqual(alturas[2], alturas[0], delta=0.5)
        self.assertGreater(alturas[0], 20)
        # la tabla recien creada: su fila vacia tambien
        n = self.ev("Folium.Editor.modelo().agregarTabla(%r, null)" % SID)
        self.esperar_hoja()
        h = self.ev("%s.querySelector('table[data-ref=\"b:%s:%s\"] tbody tr').getBoundingClientRect().height" % (IF, SID, n))
        self.assertAlmostEqual(h, alturas[0], delta=0.5)

    # ---------- 4. barra + de filas ----------
    def test_barra_mas_de_filas(self):
        t = self.tabla(["A", "B", "C"], [["uno", "dos", "tres"], ["cuatro", "cinco", "seis"]])
        self.mostrar(t)
        sel = 'table[data-ref="b:%s:%s"]' % (SID, t)
        r = self.pos(sel)
        fila = self.ev("Math.min.apply(null,Array.from(%s.querySelectorAll('%s tbody tr')).map(x=>x.getBoundingClientRect().height))" % (IF, sel))
        self.nav.raton("mouseMoved", r["l"] + r["w"] / 2, r["t"] + r["h"] - 20)
        self.nav.raton("mouseMoved", r["l"] + r["w"] / 2, r["t"] + r["h"] + 3)
        time.sleep(0.3)
        b = self.pos(".f-mas")
        self.assertAlmostEqual(b["w"], r["w"], delta=1)                    # del ancho de la tabla
        self.assertAlmostEqual(b["l"], r["l"], delta=1)
        self.assertAlmostEqual(b["h"], 0.7 * fila, delta=1.5)              # alrededor del 70 % de una fila de una linea
        self.assertLess(b["h"], fila)
        self.captura("barra_mas.png")
        # el cursor puede bajar hasta el ultimo pixel de la barra sin que desaparezca
        self.nav.raton("mouseMoved", b["l"] + 4, b["t"] + b["h"] - 1)
        time.sleep(0.3)
        self.assertEqual(self.ev("%s.querySelectorAll('.f-mas').length" % IF), 1)
        # clic en la esquina inferior izquierda, en el centro y en el extremo derecho: cada uno agrega una fila
        for dx, dy in ((0.01, 0.9), (0.5, 0.5), (0.99, 0.1)):
            antes = len(self.tabla_datos(t)["filas"])
            r = self.pos(sel)
            self.nav.raton("mouseMoved", r["l"] + r["w"] / 2, r["t"] + r["h"] + 3)
            time.sleep(0.3)
            self.clic(".f-mas", dx=dx, dy=dy)
            self.esperar_hoja()
            self.assertEqual(len(self.tabla_datos(t)["filas"]), antes + 1, (dx, dy))

    # ---------- 5. ancho minimo ----------
    def test_ancho_minimo_al_arrastrar_y_en_el_panel(self):
        t = self.tabla(["Identificador", "Estado", "Notas"], [["ab", "x", "y"]], anchos=[60, 50, 40])
        self.mostrar(t)
        m1 = self.ev("Folium.Editor.modelo().anchoMinimo(%r, %r, 'c1')" % (SID, t))
        m2 = self.ev("Folium.Editor.modelo().anchoMinimo(%r, %r, 'c2')" % (SID, t))
        self.assertGreater(m1, 15)                                           # lo que mide "Identificador"
        self.assertLess(m1, 60)
        # una cabecera de varias palabras solo necesita la mas larga
        self.ev("Folium.Editor.modelo().propiedadColumna(%r, %r, 'c3', 'titulo', 'Notas del equipo')" % (SID, t))
        self.esperar_hoja()
        m3 = self.ev("Folium.Editor.modelo().anchoMinimo(%r, %r, 'c3')" % (SID, t))
        self.assertLess(m3, self.ev("Folium.Editor.modelo().medidor.contenido(%r, %r, 'c3')" % (SID, t)))
        self.ev("Folium.Editor.modelo().propiedadColumna(%r, %r, 'c3', 'titulo', 'Notas')" % (SID, t))
        self.esperar_hoja()
        # arrastrar el borde entre la 1.a y la 2.a columna muy a la izquierda: la 1.a se queda en su minimo
        th = self.pos(self.cabecera(t, "c1"))
        x, y = th["l"] + th["w"], th["t"] + th["h"] / 2
        self.nav.raton("mouseMoved", x - 20, y)
        self.nav.raton("mouseMoved", x, y)
        time.sleep(0.2)
        self.nav.raton("mousePressed", x, y)
        for i in range(1, 8):
            self.nav.raton("mouseMoved", x - 60 * i, y, buttons=1)
        self.nav.raton("mouseReleased", x - 420, y)
        self.esperar_hoja()
        a = self.anchos(t)
        self.assertAlmostEqual(a[0], m1, delta=0.01)
        self.assertAlmostEqual(sum(a), 150, places=3)
        self.assertTrue(self.ev("%s.querySelector(%r).scrollWidth<=%s.querySelector(%r).clientWidth+1" % (IF, self.cabecera(t, "c1"), IF, self.cabecera(t, "c1"))))
        # ahora al reves: la 2.a columna (la que cede) tampoco baja de su minimo
        th = self.pos(self.cabecera(t, "c1"))
        x, y = th["l"] + th["w"], th["t"] + th["h"] / 2
        self.nav.raton("mouseMoved", x + 20, y)
        self.nav.raton("mouseMoved", x, y)
        time.sleep(0.2)
        self.nav.raton("mousePressed", x, y)
        for i in range(1, 8):
            self.nav.raton("mouseMoved", x + 60 * i, y, buttons=1)
        self.nav.raton("mouseReleased", x + 420, y)
        self.esperar_hoja()
        a = self.anchos(t)
        self.assertAlmostEqual(a[1], m2, delta=0.01)
        self.assertAlmostEqual(sum(a), 150, places=3)
        # en el panel: escribir un ancho menor que el minimo se rechaza y el campo vuelve al ancho guardado
        self.clic(self.cabecera(t, "c1"))
        guardado = self.anchos(t)[0]
        self.ev("(()=>{const i=document.querySelector('#props input[type=number]');i.value='5';i.dispatchEvent(new Event('change',{bubbles:true}));})()")
        time.sleep(0.5)
        self.assertEqual(self.anchos(t)[0], guardado)
        self.assertIn("mínimo", self.ev("document.getElementById('aviso-flotante').textContent"))
        self.assertEqual(float(self.ev("document.querySelector('#props input[type=number]').value")), guardado)
        # y con el minimo exacto si se acepta
        self.ev("(()=>{const i=document.querySelector('#props input[type=number]');i.value=%r;i.dispatchEvent(new Event('change',{bubbles:true}));})()" % m1)
        time.sleep(0.5)
        self.assertEqual(self.anchos(t)[0], m1)
        self.ev("Folium.Editor.modelo().ajustarAnchos(%r, %r)" % (SID, t))      # deja la tabla sumando 150 mm
        # cabecera vacia: el minimo de siempre, 5 mm
        self.ev("Folium.Editor.modelo().propiedadColumna(%r, %r, 'c3', 'titulo', '')" % (SID, t))
        self.esperar_hoja()
        self.assertEqual(self.ev("Folium.Editor.modelo().anchoMinimo(%r, %r, 'c3')" % (SID, t)), 5)

    # ---------- 6. indice con nivel 3 ----------
    def test_indice_con_nivel_3(self):
        self.ev("(()=>{const m=Folium.Editor.modelo();"
                "m.agregarSeccion(null,'despues','Historial de pruebas');"
                "m.marcarSeccion('historial-de-pruebas','sin_numeracion_hijas',true);"
                "m.agregarSeccion('historial-de-pruebas','dentro','Entrega uno');"
                "m.agregarSeccion('entrega-uno','dentro','Recursos creados');"
                "m.agregarSeccion('entrega-uno','dentro','Recursos modificados');})()")
        self.esperar_hoja()
        d = IF
        n3 = self.ev("%s.querySelectorAll('h3[data-id]').length" % d)
        self.assertGreaterEqual(n3, 3)
        self.assertEqual(self.ev("%s.querySelectorAll('.te.l3').length" % d), n3)
        total = self.ev("%s.querySelectorAll('.page:not(.cover) h1[data-id],.page h2[data-id],.page h3[data-id]').length" % d)
        self.assertEqual(self.ev("%s.querySelectorAll('.te').length" % d), total)
        # sin numero, con mas sangrado que el nivel 2, con numero de pagina y enlace al titulo
        datos = self.ev("""(()=>{const d=%s;const w=%s;
            const l2=d.querySelector('.te.l2'), l3=d.querySelector('.te.l3');
            const sang=e=>{const x=e.querySelector('a').getBoundingClientRect().left-e.getBoundingClientRect().left;return x;};
            return {n3:Array.from(d.querySelectorAll('.te.l3 .n')).map(e=>e.textContent),
                    sangria2:sang(l2), sangria3:sang(l3),
                    enlaces:Array.from(d.querySelectorAll('.te.l3 a')).map(a=>[a.getAttribute('href'),a.textContent])};})()""" % (d, IW))
        self.assertEqual(set(datos["n3"]), {""})
        self.assertGreater(datos["sangria3"], datos["sangria2"] + 5)
        self.assertIn(["#recursos-creados", "Recursos creados"], datos["enlaces"])
        self.assertIn(["#recursos-modificados", "Recursos modificados"], datos["enlaces"])
        # las entregas (nivel 2 bajo sin_numeracion_hijas) siguen sin letra y sus hijos de nivel 3 cuelgan debajo
        orden = self.ev("Array.from(%s.querySelectorAll('.te')).map(e=>[e.className.replace('te','').trim(),e.querySelector('.n').textContent,e.querySelector('a').textContent])" % d)
        i = [x[2] for x in orden].index("Entrega uno")
        self.assertEqual(orden[i][:2], ["l2", ""])
        self.assertEqual([x[0] for x in orden[i + 1:i + 3]], ["l3", "l3"])
        # el numero de pagina del indice es el de la hoja donde esta el titulo
        pag = self.ev("""(()=>{const d=%s;const r=[];d.querySelectorAll('.te.l3').forEach(e=>{
            const id=e.querySelector('a').getAttribute('href').slice(1);
            const h=d.getElementById(id);const hoja=h.closest('.page');
            const n=Array.from(d.querySelectorAll('.page')).indexOf(hoja)+1;
            r.push([e.querySelector('.p').textContent,String(n)]);});return r;})()""" % d)
        for del_indice, de_la_hoja in pag:
            self.assertEqual(del_indice, de_la_hoja)
        # mismo efecto al pasar el cursor que los otros niveles
        self.ev("%s.querySelector('.te.l3').scrollIntoView({block:'center'})" % d)
        time.sleep(0.3)
        r = self.pos(".te.l3")
        antes = self.ev("%s.getComputedStyle(%s.querySelector('.te.l3')).color" % (IW, IF))
        self.nav.raton("mouseMoved", r["l"] + r["w"] / 2, r["t"] + r["h"] / 2)
        time.sleep(0.5)
        despues = self.ev("%s.getComputedStyle(%s.querySelector('.te.l3')).color" % (IW, IF))
        self.assertNotEqual(antes, despues)
        # captura del indice
        self.ev("%s.querySelector('.te').scrollIntoView({block:'start'})" % d)
        self.nav.raton("mouseMoved", 5, 5)
        self.ev("%s.scrollTo(0,%s.querySelectorAll('.page')[1].offsetTop-8)" % (IW, IF))
        time.sleep(0.4)
        self.captura("indice_nivel_3.png")

    @unittest.skipUnless(all((RAIZ / "referencia" / n).is_file() for n in (
        "plantilla_documento_1_general.html", "plantilla_documento_2_repositorio.html", "plantilla_documento_3_compartidos.html")),
        "No esta referencia/ (no se sube a git)")
    def test_indice_de_las_referencias_con_nivel_3(self):
        for nombre, h3 in (("plantilla_documento_1_general.html", 0), ("plantilla_documento_2_repositorio.html", 10),
                           ("plantilla_documento_3_compartidos.html", 17)):
            self.nav.navegar((RAIZ / "referencia" / nombre).as_uri())
            self.nav.esperar_hojas()
            r = self.nav.evaluar("({te:document.querySelectorAll('.te').length,l3:document.querySelectorAll('.te.l3').length,"
                                 "titulos:document.querySelectorAll('.content h1,.content h2,.content h3').length,"
                                 "sinnum:Array.from(document.querySelectorAll('.te.l3 .n')).every(e=>e.textContent==='')})")
            self.assertEqual(r["l3"], h3, nombre)
            self.assertEqual(r["te"], r["titulos"], nombre)
            self.assertTrue(r["sinnum"], nombre)
        self.nav.navegar(self.base + "/")
        self.nav.esperar("window.Folium && Folium.Editor.modelo() && %s.querySelector('[data-ref^=\"b:\"]')" % IF)


if __name__ == "__main__":
    if len(sys.argv) > 1 and not sys.argv[1].startswith("-"):
        CAPTURAS = sys.argv.pop(1)
    unittest.main(verbosity=1)
