"""Prueba del color "Resaltar texto en Consolas" con Edge o Chrome sin pantalla (se omite si no hay).

Mide los colores reales (getComputedStyle) del texto en Consolas, de un enlace en Consolas y del
fondo gris de los parrafos, con la casilla activada y desactivada, en el editor, en el documento
para imprimir (con medios de pantalla y de impresion) y en el HTML de una version guardada.
Todos los datos son inventados.   Uso: python pruebas/probar_consolas.py
"""
import copy
import datetime
import json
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
import versiones

NORMAL = "rgb(26, 26, 26)"
CONSOLAS = "rgb(70, 120, 134)"
ENLACE = "rgb(0, 112, 192)"
FONDO = "rgb(238, 242, 246)"

MEDIR = """(() => {
  const d = %s;
  const c = (s) => { const e = d.querySelector(s); if (!e) return null; const st = getComputedStyle(e);
    return {color: st.color, fondo: st.backgroundColor, subrayado: st.textDecorationLine}; };
  return {parrafo: c('#p-codigo code'), enlace: c('#p-enlace a code'), enlace2: c('#p-enlace2 code a'),
          celda: c('#t-ident td code'), normal: c('#p-normal'), enlace_texto: c('#p-enlace a')};
})()"""


def documento(base):
    doc = copy.deepcopy(base)
    sec = doc["secciones"][0]
    sec["bloques"] = [
        {"tipo": "parrafo", "id": "b1", "texto": "Texto normal"},
        {"tipo": "parrafo", "id": "b2", "texto": "Con `codigo` aqui"},
        {"tipo": "parrafo", "id": "b3", "texto": "Enlace [`en consolas`](https://ejemplo.test/a) y [texto](https://ejemplo.test/b)"},
        {"tipo": "parrafo", "id": "b4", "texto": "Otro [enlace](https://ejemplo.test/c)"},
        {"tipo": "tabla", "id": "b5", "clase": "registro", "columnas": [{"id": "c1", "titulo": "Nombre", "tipo": "identificador", "ancho_mm": 60},
                                                    {"id": "c2", "titulo": "Nota", "tipo": "texto", "ancho_mm": 90}],
         "filas": [{"id": "f1", "celdas": {"c1": "ejemplo-uno", "c2": "texto"}}],
         "siguiente_fila": 2, "siguiente_columna": 3},
    ]
    sec["siguiente_bloque"] = 6
    sec["secciones"] = []
    return doc


@unittest.skipUnless(cdp.buscar_navegador(), "No hay Edge ni Chrome (usa FOLIUM_NAVEGADOR)")
class PruebasConsolas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        t = Path(cls.tmp.name)
        (t / "trabajo" / "010_Demo").mkdir(parents=True)
        (t / "proceso").mkdir()
        cls.app = aplicacion.abrir("DEMOAP", t / "trabajo" / "010_Demo", t / "proceso")
        for d in documentos.DOCUMENTOS:
            doc = json.loads((RAIZ / "pruebas" / "datos" / (d + ".json")).read_text(encoding="utf-8"))
            if d == "general":
                doc = documento(doc)
            documentos.guardar_documento(cls.app.actual / (d + ".json"), doc)
        servidor.ESTADO["app"] = cls.app
        cls.http = servidor.crear_servidor(0)
        cls.base = "http://127.0.0.1:%d" % cls.http.server_address[1]
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.nav = cdp.Navegador().__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.nav.__exit__(None, None, None)
        cls.http.shutdown()
        cls.http.server_close()
        servidor.ESTADO["app"] = None
        cls.tmp.cleanup()

    def medir(self, url, esperar_hojas=True, marco=False):
        self.nav.navegar(url)
        if marco:
            self.nav.esperar("window.Folium && Folium.Editor.modelo() && document.getElementById('hoja').contentDocument.querySelector('[data-ref^=\"b:\"]')")
            donde = "document.getElementById('hoja').contentDocument"
        else:
            self.nav.esperar_hojas()
            donde = "document"
        # los parrafos y la tabla se identifican por su orden
        self.nav.evaluar("""(() => { const d = %s; const ps = [...d.querySelectorAll('.page p, .page td')];
          const por = (re) => ps.find(p => re.test(p.textContent));
          por(/^Con codigo/).id = 'p-codigo'; por(/^Enlace en consolas/).id = 'p-enlace';
          por(/^Otro enlace/).id = 'p-enlace2'; por(/^Texto normal/).id = 'p-normal';
          d.querySelector('.page table').id = 't-ident'; })()""" % donde)
        return self.nav.evaluar(MEDIR % donde)

    def comprobar(self, m, activada):
        self.assertEqual(m["parrafo"]["color"], CONSOLAS if activada else NORMAL, "texto en Consolas en un parrafo")
        self.assertEqual(m["parrafo"]["fondo"], FONDO, "el fondo gris de los parrafos no cambia")
        self.assertEqual(m["celda"]["color"], CONSOLAS if activada else NORMAL, "celda de tipo identificador")
        self.assertEqual(m["celda"]["fondo"], "rgba(0, 0, 0, 0)", "sin fondo nuevo en las celdas")
        self.assertEqual(m["enlace"]["color"], ENLACE, "un enlace en Consolas gana con su color")
        self.assertEqual(m["enlace_texto"]["subrayado"], "underline")
        self.assertEqual(m["enlace_texto"]["color"], ENLACE)
        self.assertEqual(m["normal"]["color"], NORMAL, "el texto normal no cambia")

    def test_color_con_la_casilla_desactivada_y_activada(self):
        aplicacion.guardar_config(self.app, {"resaltar_consolas": False})
        self.comprobar(self.medir(self.base + "/imprimir/borrador/general?sin_imprimir=1"), False)
        aplicacion.guardar_config(self.app, {"resaltar_consolas": True})
        self.comprobar(self.medir(self.base + "/imprimir/borrador/general?sin_imprimir=1"), True)
        # en la impresion (medios de impresion)
        self.nav.llamar("Emulation.setEmulatedMedia", media="print")
        try:
            self.comprobar(self.nav.evaluar(MEDIR % "document"), True)
        finally:
            self.nav.llamar("Emulation.setEmulatedMedia", media="")

    def test_en_el_editor(self):
        for activada in (False, True):
            aplicacion.guardar_config(self.app, {"resaltar_consolas": activada})
            self.comprobar(self.medir(self.base + "/", marco=True), activada)

    def test_casilla_de_la_pagina_de_configuracion_cambia_hoja_y_estado(self):
        aplicacion.guardar_config(self.app, {"resaltar_consolas": False})
        self.nav.navegar(self.base + "/")
        self.nav.esperar("window.Folium && Folium.Editor.modelo()")
        self.assertFalse(self.nav.evaluar("[...document.querySelectorAll('#props label.casilla')].some(l=>l.textContent.includes('Consolas'))"),
                         "la casilla ya no esta en el panel derecho")
        self.nav.evaluar("document.getElementById('btn-config').click()")
        self.nav.esperar("!document.getElementById('pantalla-config').hidden && document.querySelector('#config-contenido label.casilla input')")
        self.nav.evaluar("document.querySelector('#config-contenido label.casilla input').click()")
        self.nav.esperar("document.querySelector('#config-contenido label.casilla input').checked")
        self.nav.evaluar("document.getElementById('config-volver').click()")
        self.nav.esperar("document.getElementById('hoja').contentDocument.body.classList.contains('consolas-color')")
        self.assertTrue(aplicacion.cargar_config(self.app)["resaltar_consolas"])

    def test_la_version_guardada_conserva_como_se_veia(self):
        aplicacion.guardar_config(self.app, {"resaltar_consolas": True})
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, datetime.date(2026, 1, 5))
        aplicacion.guardar_config(self.app, {"resaltar_consolas": False})
        m = self.medir(self.base + "/imprimir/general/20260105-v01?sin_imprimir=1")
        self.comprobar(m, True)                        # sigue activada aunque la configuracion ya no lo este


if __name__ == "__main__":
    unittest.main(verbosity=1)
