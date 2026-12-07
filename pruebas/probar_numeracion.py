"""Numeracion con y sin sin_numeracion_hijas, en la hoja, en el indice y en la estructura, y panel
izquierdo con la paleta fija; con Edge o Chrome sin pantalla (se omite si no hay navegador).
Todos los datos son inventados.
Uso: python pruebas/probar_numeracion.py [ruta_de_captura.png]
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
CAPTURA = None


@unittest.skipUnless(cdp.buscar_navegador(), "No hay Edge ni Chrome (usa FOLIUM_NAVEGADOR)")
class PruebasNumeracion(unittest.TestCase):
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
        cls.nav = cdp.Navegador(1500, 800).__enter__()
        cls.nav.navegar(cls.base + "/")
        cls.nav.esperar("window.Folium && Folium.Editor.modelo() && %s.querySelector('[data-ref^=\"b:\"]')" % IF)

    @classmethod
    def tearDownClass(cls):
        cls.nav.__exit__(None, None, None)
        cls.http.shutdown()
        cls.http.server_close()
        servidor.ESTADO["app"] = None
        cls.tmp.cleanup()

    def ev(self, js):
        return self.nav.evaluar(js)

    def numeros_hoja(self):
        """{id: numero} de los h1 y h2 de la hoja (vacio si no tiene)."""
        return self.ev("(()=>{const r={};%s.querySelectorAll('h1[data-id],h2[data-id]').forEach(h=>{"
                       "const n=h.querySelector('.num');r[h.dataset.id]=n?n.textContent:'';});return r;})()" % IF)

    def numeros_indice(self):
        """Numero de cada entrada del indice de nivel 1 y 2, en orden, con su texto (las de nivel 3 no llevan numero)."""
        return self.ev("(()=>Array.from(%s.querySelectorAll('.te:not(.l3)')).map(e=>[e.querySelector('.n').textContent,"
                       "e.querySelector('a').textContent]))()" % IF)

    def numeros_arbol(self):
        return self.ev("Folium.Editor.modelo().numeracion()")

    def esperar(self):
        time.sleep(1.2)

    def test_numeracion_con_y_sin_la_propiedad(self):
        self.ev("(()=>{const m=Folium.Editor.modelo();m.agregarSeccion('descripcion','dentro','Primera hija');"
                "m.agregarSeccion('descripcion','dentro','Segunda hija');})()")
        self.esperar()
        h = self.numeros_hoja()
        self.assertEqual([h["descripcion"], h["primera-hija"], h["segunda-hija"], h["versiones"], h["tag-desplegado"]],
                         ["1.", "a)", "b)", "2.", "a)"])
        self.assertEqual([n for n, _ in self.numeros_indice()], ["1.", "a)", "b)", "2.", "a)"])
        # se activa en la seccion 1: sus hijas pierden la letra; el resto no cambia ni salta
        self.ev("Folium.Editor.modelo().marcarSeccion('descripcion','sin_numeracion_hijas',true)")
        self.esperar()
        h = self.numeros_hoja()
        self.assertEqual([h["descripcion"], h["primera-hija"], h["segunda-hija"], h["versiones"], h["tag-desplegado"]],
                         ["1.", "", "", "2.", "a)"])
        indice = self.numeros_indice()
        self.assertEqual([n for n, _ in indice], ["1.", "", "", "2.", "a)"])
        self.assertEqual([t for _, t in indice][1:3], ["Primera hija", "Segunda hija"])     # el titulo no se recorta
        arbol = self.numeros_arbol()
        self.assertEqual([arbol[i] for i in ("descripcion", "primera-hija", "segunda-hija", "versiones", "tag-desplegado")],
                         ["1.", "", "", "2.", "a)"])
        # en la hoja, el h2 sin numero va pegado al margen (sin el sangrado del numero); los numerados lo conservan
        sangrias = self.ev("(()=>{const r={};%s.querySelectorAll('h2[data-id]').forEach(h=>{"
                           "r[h.dataset.id]=parseFloat(getComputedStyle(h).paddingLeft);});return r;})()" % IF)
        self.assertEqual(sangrias["primera-hija"], 0)
        self.assertEqual(sangrias["segunda-hija"], 0)
        self.assertGreater(sangrias["tag-desplegado"], 20)
        # y al reves, en la seccion 2
        self.ev("(()=>{const m=Folium.Editor.modelo();m.marcarSeccion('descripcion','sin_numeracion_hijas',false);"
                "m.marcarSeccion('versiones','sin_numeracion_hijas',true);})()")
        self.esperar()
        h = self.numeros_hoja()
        self.assertEqual([h["primera-hija"], h["segunda-hija"], h["tag-desplegado"]], ["a)", "b)", ""])
        self.ev("Folium.Editor.modelo().marcarSeccion('versiones','sin_numeracion_hijas',false)")

    def test_casilla_solo_en_el_nivel_1(self):
        self.ev("Folium.Editor.seleccionar({tipo:'seccion',id:'descripcion'})")
        time.sleep(0.3)
        casilla = ("Array.from(document.querySelectorAll('#props label.casilla')).find(l=>l.textContent.includes('Sin numeración'))"
                   ".querySelector('input').disabled")
        self.assertFalse(self.ev(casilla))
        self.ev("Folium.Editor.seleccionar({tipo:'seccion',id:'tag-desplegado'})")
        time.sleep(0.3)
        self.assertTrue(self.ev(casilla))

    def test_panel_izquierdo_con_paleta_fija(self):
        self.ev("(()=>{const m=Folium.Editor.modelo();for(let i=1;i<=30;i++)m.agregarSeccion(null,'despues','Entrega '+i);})()")
        self.esperar()
        caja = self.ev("(()=>{const r=e=>{const b=document.getElementById(e).getBoundingClientRect();return [b.top,b.bottom];};"
                       "return {panel:r('panel-izq'),paleta:r('paleta'),arbol:r('arbol'),"
                       "scroll:document.getElementById('arbol').scrollHeight>document.getElementById('arbol').clientHeight,"
                       "panelScroll:document.getElementById('panel-izq').scrollHeight>document.getElementById('panel-izq').clientHeight};})()")
        self.assertTrue(caja["scroll"], "el arbol largo se desplaza")
        self.assertFalse(caja["panelScroll"], "el panel no se desplaza")
        self.assertLess(caja["paleta"][1], caja["arbol"][0])
        self.assertLessEqual(caja["arbol"][1], caja["panel"][1] + 1)
        # al desplazar la estructura, la paleta no se mueve
        antes = caja["paleta"][0]
        self.ev("document.getElementById('arbol').scrollTop=9999")
        time.sleep(0.2)
        self.assertEqual(self.ev("document.getElementById('paleta').getBoundingClientRect().top"), antes)
        filas = self.ev("(()=>{const t=Array.from(document.querySelectorAll('#paleta .pieza')).map(p=>Math.round(p.getBoundingClientRect().top));"
                        "return new Set(t).size;})()")
        self.assertLessEqual(filas, 2, "la paleta ocupa una o dos filas")
        if CAPTURA:
            self.ev("document.getElementById('arbol').scrollTop=0")
            self.ev("Folium.Editor.modelo().marcarSeccion('descripcion','sin_numeracion_hijas',true)")
            time.sleep(0.8)
            self.nav.captura(CAPTURA)


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].endswith(".png"):
        CAPTURA = sys.argv.pop(1)
    unittest.main()
