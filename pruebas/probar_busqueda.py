"""Prueba del buscador (Ctrl+F y Ctrl+H) con Edge o Chrome sin pantalla; se omite si no hay navegador.
Escribe en el campo, recorre las coincidencias con las flechas, comprueba el resaltado en la hoja y
reemplaza una y todas. Todos los datos son inventados.
Uso: python pruebas/probar_busqueda.py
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


@unittest.skipUnless(cdp.buscar_navegador(), "No hay Edge ni Chrome (usa FOLIUM_NAVEGADOR)")
class PruebasBusqueda(unittest.TestCase):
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

    @classmethod
    def tearDownClass(cls):
        cls.nav.__exit__(None, None, None)
        cls.http.shutdown()
        cls.http.server_close()
        servidor.ESTADO["app"] = None
        cls.tmp.cleanup()

    def ev(self, js):
        return self.nav.evaluar(js)

    def escribir(self, id_, valor):
        self.ev("(()=>{const i=document.getElementById(%r);i.value=%r;i.dispatchEvent(new Event('input',{bubbles:true}));})()" % (id_, valor))
        time.sleep(0.4)

    def cuenta(self):
        return self.ev("document.getElementById('bus-cuenta').textContent")

    def resaltados(self):
        return self.ev("(()=>{const w=document.getElementById('hoja').contentWindow;"
                       "const g=n=>{const h=w.CSS.highlights.get(n);return h?Array.from(h).map(r=>r.toString()):[];};"
                       "return {todos:g('f-busca'),actual:g('f-busca-actual')};})()")

    def test_buscar_navegar_y_reemplazar(self):
        # Ctrl+F abre el buscador
        self.ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true,cancelable:true}))")
        self.assertFalse(self.ev("document.getElementById('buscador').hidden"))
        self.escribir("bus-texto", "EJEMPLO")
        total = int(self.cuenta().split(" de ")[1])
        self.assertGreaterEqual(total, 3)
        self.assertEqual(self.cuenta(), "1 de %d" % total)
        # la coincidencia actual esta marcada en la hoja, con el texto exacto, y las demas tambien
        r = self.resaltados()
        self.assertEqual([x.lower() for x in r["actual"]], ["ejemplo"])
        self.assertTrue(all(x.lower() == "ejemplo" for x in r["todos"]))
        # flecha abajo y arriba (con vuelta)
        self.ev("document.getElementById('bus-sig').click()")
        self.assertEqual(self.cuenta(), "2 de %d" % total)
        self.ev("document.getElementById('bus-ant').click()")
        self.ev("document.getElementById('bus-ant').click()")
        self.assertEqual(self.cuenta(), "%d de %d" % (total, total))
        # palabra completa y mayusculas
        self.ev("document.getElementById('bus-mayus').click()")
        self.assertEqual(self.cuenta(), "Sin resultados")
        self.ev("document.getElementById('bus-mayus').click()")
        # reemplazar una: queda un paso en el historial y baja el total
        pasos = self.ev("Folium.Editor.modelo().antes.length")
        self.ev("document.getElementById('bus-modo').click()")
        self.escribir("bus-reemplazo", "muestra")
        self.ev("document.getElementById('bus-uno').click()")
        time.sleep(0.8)
        self.assertEqual(self.ev("Folium.Editor.modelo().antes.length"), pasos + 1)
        self.assertEqual(self.cuenta().split(" de ")[1], str(total - 1))
        # reemplazar todas: un solo paso mas, nada queda y Deshacer lo recupera
        self.ev("document.getElementById('bus-todas').click()")
        time.sleep(0.8)
        self.assertEqual(self.ev("Folium.Editor.modelo().antes.length"), pasos + 2)
        self.assertEqual(self.cuenta(), "Sin resultados")
        self.ev("Folium.Editor.deshacer()")
        time.sleep(0.8)
        self.assertEqual(self.cuenta().split(" de ")[1], str(total - 1))
        # Escape cierra y quita el resaltado
        self.ev("document.getElementById('bus-texto').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))")
        self.assertTrue(self.ev("document.getElementById('buscador').hidden"))
        self.assertEqual(self.resaltados()["todos"], [])


if __name__ == "__main__":
    unittest.main()
