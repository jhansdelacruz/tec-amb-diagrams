"""Pruebas de los temas de los documentos con Edge o Chrome sin pantalla (se omiten si no hay).

Miden los colores reales (getComputedStyle) de cada tema, que la paginacion no cambia de un tema
a otro, que lo que no depende del tema no cambia y que el efecto del indice no aparece al imprimir.
Todos los datos son inventados.   Uso: python pruebas/probar_temas.py
"""
import json
import shutil
import sys
import tempfile
import threading
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import aplicacion
import cdp
import documentos
import servidor

MEDIR = """(() => {
  const q = (s, pseudo) => { const e = document.querySelector(s); return e ? getComputedStyle(e, pseudo || null) : null; };
  const h1 = q('.page h1'), h3 = q('.page h3'), org = q('.cover .org'), th = q('.page th'), td = q('.page tbody tr:not(:last-child) td'),
        call = q('.callout'), cod = q('.page p code'), toc = q('.toc-t'), nota = q('p.note'),
        enlace = q('.page a.lnk, .page a.int'), pend = q('td.pend, td.sin, td.acc'), na = q('td.na, td.noex'),
        banner = q('.cover .banner'), linea = q('.cover .banner', '::before'), p = q('.page p:not(.note):not(.fld)');
  const ult = document.querySelector('.page tbody tr:last-child td');
  return {h1: h1.color, h3: h3.color, org: org.color, toc: toc.color,
    thFondo: th.backgroundColor, thTexto: th.color, thInf: th.borderBottomColor, thInfAncho: th.borderBottomWidth,
    thSup: th.borderTopStyle, thSupColor: th.borderTopColor, tdBorde: td.borderBottomColor,
    ultima: getComputedStyle(ult).borderBottomColor, callout: call.backgroundColor, calloutBorde: call.borderLeftColor,
    codigoFondo: cod.backgroundColor, enlace: enlace.color, enlaceSub: enlace.textDecorationLine,
    amarillo: pend ? pend.backgroundColor : null, gris: na ? na.backgroundColor : null, texto: p.color, nota: nota.color,
    fondoPortada: banner.backgroundImage, lineaPortada: linea.backgroundImage,
    fuente: h1.fontFamily, margen: getComputedStyle(document.querySelector('.page .content')).left};
})()"""

ARANDANO = {
    "h1": "rgb(0, 112, 192)", "h3": "rgb(15, 71, 97)", "org": "rgb(15, 71, 97)", "toc": "rgb(0, 112, 192)",
    "thFondo": "rgb(243, 247, 251)", "thTexto": "rgb(15, 71, 97)", "thInf": "rgb(15, 71, 97)", "thSup": "solid",
    "thSupColor": "rgb(201, 211, 221)", "tdBorde": "rgb(201, 211, 221)", "ultima": "rgb(15, 71, 97)",
    "callout": "rgb(243, 247, 251)", "calloutBorde": "rgb(0, 112, 192)", "codigoFondo": "rgb(238, 242, 246)",
}
GRANADA = {
    "h1": "rgb(236, 0, 0)", "h3": "rgb(179, 0, 0)", "org": "rgb(179, 0, 0)", "toc": "rgb(236, 0, 0)",
    "thFondo": "rgb(236, 0, 0)", "thTexto": "rgb(255, 255, 255)", "thInf": "rgb(179, 0, 0)", "thSup": "none",
    "tdBorde": "rgb(242, 196, 196)", "ultima": "rgb(179, 0, 0)",
    "callout": "rgb(255, 240, 240)", "calloutBorde": "rgb(236, 0, 0)", "codigoFondo": "rgb(246, 238, 238)",
}
IGUALES = {"enlace": "rgb(0, 112, 192)", "enlaceSub": "underline", "amarillo": "rgb(255, 242, 204)",
           "gris": "rgb(237, 237, 237)", "texto": "rgb(26, 26, 26)", "nota": "rgb(89, 89, 89)"}


@unittest.skipUnless(cdp.buscar_navegador(), "No hay Edge ni Chrome (usa FOLIUM_NAVEGADOR)")
class PruebasTemas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        t = Path(cls.tmp.name)
        (t / "trabajo" / "010_Demo").mkdir(parents=True)
        (t / "proceso").mkdir()
        cls.app = aplicacion.abrir("DEMOAP", t / "trabajo" / "010_Demo", t / "proceso")
        for d in documentos.DOCUMENTOS:
            shutil.copyfile(RAIZ / "pruebas" / "datos" / (d + ".json"), cls.app.actual / (d + ".json"))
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

    def abrir(self, doc, tema):
        aplicacion.guardar_config(self.app, {"tema": tema})
        self.nav.navegar(self.base + "/imprimir/borrador/%s?sin_imprimir=1" % doc)
        return self.nav.esperar_hojas()

    def test_colores_de_cada_tema(self):
        self.abrir("general", "arandano")
        a = self.nav.evaluar(MEDIR)
        for k, v in ARANDANO.items():
            self.assertEqual(a[k], v, "arandano " + k)
        self.assertEqual(a["thInfAncho"], "2px")
        self.assertIn("rgba(0, 215, 190, 0.2)", a["fondoPortada"])
        self.assertIn("rgb(93, 187, 99) 0%", a["lineaPortada"])
        self.abrir("general", "granada")
        g = self.nav.evaluar(MEDIR)
        for k, v in GRANADA.items():
            self.assertEqual(g[k], v, "granada " + k)
        self.assertIn("rgba(236, 0, 0, 0.12) 0%", g["fondoPortada"])
        self.assertIn("rgba(236, 0, 0, 0.06) 38%", g["fondoPortada"])
        self.assertIn("rgba(236, 0, 0, 0.02) 72%", g["fondoPortada"])
        self.assertIn("rgb(255, 90, 90) 0%", g["lineaPortada"])
        self.assertIn("rgb(236, 0, 0) 45%", g["lineaPortada"])
        self.assertIn("rgb(179, 0, 0) 100%", g["lineaPortada"])
        # no cambian con el tema: enlaces, estados, texto, notas, fuentes y margenes
        for k, v in IGUALES.items():
            self.assertEqual(a[k], v, "arandano " + k)
            self.assertEqual(g[k], v, "granada " + k)
        self.assertEqual((a["fuente"], a["margen"]), (g["fuente"], g["margen"]))

    def test_consolas_y_enlaces_no_dependen_del_tema(self):
        aplicacion.guardar_config(self.app, {"resaltar_consolas": True})
        try:
            for tema in ("arandano", "granada"):
                self.abrir("general", tema)
                color = self.nav.evaluar("getComputedStyle(document.querySelector('.page p code')).color")
                self.assertEqual(color, "rgb(70, 120, 134)", tema)
        finally:
            aplicacion.guardar_config(self.app, {"resaltar_consolas": False})

    def test_la_paginacion_es_la_misma_en_todos_los_temas(self):
        for doc in documentos.DOCUMENTOS:
            hojas = [self.abrir(doc, t) for t in ("arandano", "granada", "arandano")]
            self.assertEqual(len(set(hojas)), 1, "%s: %s" % (doc, hojas))
            self.nav.evaluar("1")
            alturas = []
            for t in ("arandano", "granada"):
                self.abrir(doc, t)
                alturas.append(self.nav.evaluar("[...document.querySelectorAll('.page')].map(p=>p.querySelector('.content').children.length)"))
            self.assertEqual(alturas[0], alturas[1], "mismos bloques por hoja en " + doc)

    def test_efecto_del_indice_solo_en_pantalla(self):
        for tema, color in (("arandano", "rgb(0, 112, 192)"), ("granada", "rgb(236, 0, 0)")):
            self.abrir("general", tema)
            self.nav.evaluar("document.querySelector('.te').scrollIntoView({block:'center'})")
            r = self.nav.evaluar("(()=>{const r=document.querySelector('.te .x').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()")
            normal = self.nav.evaluar("getComputedStyle(document.querySelector('.te')).color")
            self.nav.raton("mouseMoved", r[0], r[1])
            self.nav.esperar("getComputedStyle(document.querySelector('.te')).color !== %r" % normal, 5)
            self.assertEqual(self.nav.evaluar("getComputedStyle(document.querySelector('.te')).color"), color)
            self.assertEqual(self.nav.evaluar("getComputedStyle(document.querySelector('.te')).cursor"), "pointer")
            self.nav.llamar("Emulation.setEmulatedMedia", media="print")
            try:
                import time
                time.sleep(0.4)       # la transicion de color dura 0,15 s
                self.assertEqual(self.nav.evaluar("getComputedStyle(document.querySelector('.te')).color"), normal,
                                 "al imprimir no hay efecto")
            finally:
                self.nav.llamar("Emulation.setEmulatedMedia", media="")
            self.nav.raton("mouseMoved", 5, 5)

    def test_clic_en_toda_la_fila_del_indice(self):
        self.abrir("general", "arandano")
        self.nav.evaluar("document.querySelector('.te .d').dispatchEvent(new MouseEvent('click',{bubbles:true}))")
        destino = self.nav.evaluar("location.hash")
        self.assertTrue(destino.startswith("#"), destino)
        self.assertTrue(self.nav.evaluar("!!document.querySelector('%s')" % destino.replace("'", "")))

    def test_pagina_de_configuracion(self):
        aplicacion.guardar_config(self.app, {"tema": "arandano"})
        self.nav.navegar(self.base + "/")
        self.nav.esperar("window.Folium && Folium.Editor.modelo()")
        self.nav.evaluar("document.getElementById('btn-config').click()")
        self.nav.esperar("document.querySelectorAll('#config-contenido label.tema').length===2")
        self.assertTrue(self.nav.evaluar("document.querySelector('#config-contenido input[value=arandano]').checked"))
        self.assertTrue(self.nav.evaluar("document.querySelector('#cuerpo').hidden"))
        self.nav.evaluar("document.querySelector('#config-contenido input[value=granada]').click()")
        self.nav.esperar("document.querySelector('#config-contenido label.tema.elegido input[value=granada]')")   # ya se guardo y se repinto
        self.assertEqual(aplicacion.cargar_config(self.app)["tema"], "granada")
        self.nav.evaluar("document.getElementById('config-volver').click()")
        self.nav.esperar("document.getElementById('hoja').contentDocument.body.classList.contains('tema-granada')")
        self.assertFalse(self.nav.evaluar("document.getElementById('hoja').contentDocument.body.classList.contains('consolas-color')"))
        # la interfaz de Folium no cambia con el tema
        self.assertEqual(self.nav.evaluar("getComputedStyle(document.getElementById('btn-guardar')).backgroundColor"), "rgb(0, 112, 192)")
        self.assertTrue(self.nav.evaluar("[...document.querySelectorAll('#pestanas button small')].every(s=>s.textContent.startsWith('Borrador'))"))
        aplicacion.guardar_config(self.app, {"tema": "arandano"})


if __name__ == "__main__":
    unittest.main(verbosity=1)
