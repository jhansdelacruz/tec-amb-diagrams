"""Pruebas de abrir aplicacion, crear documentacion y guardar versiones.
Todo ocurre en carpetas temporales con datos inventados.
Uso: python pruebas/probar_aplicacion.py
"""
import base64
import datetime
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

import aplicacion
import documentos
import validacion
import versiones
import visor

DATOS = {"proyecto": "Proyecto de ejemplo", "aplicacion": "demo", "organizacion": "Organizacion de ejemplo",
         "lider": "Persona Uno", "responsable": "Persona Dos", "repositorio": "demo-recursos"}
DIA1 = datetime.date(2026, 1, 5)
DIA2 = datetime.date(2026, 1, 6)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        self.carpeta = t / "010_Demo"
        self.infra = self.carpeta / "010_Infraestructura"
        (self.infra / "01_Arquitectura").mkdir(parents=True)
        self.proceso = t / "proceso"
        self.proceso.mkdir()
        self.app = aplicacion.abrir("DEMOAP", self.carpeta, self.proceso)

    def tearDown(self):
        self.tmp.cleanup()

    def crear_todo(self):
        aplicacion.crear_documentacion(self.app, DATOS)

    def leer(self, doc):
        return documentos.cargar_documento(self.app.actual / (doc + ".json"))

    def escribir(self, doc, datos):
        documentos.guardar_documento(self.app.actual / (doc + ".json"), datos)


class PruebasAbrir(Base):
    def test_crea_solo_las_carpetas_previstas(self):
        hijos = sorted(p.name for p in self.infra.iterdir())
        self.assertEqual(hijos, ["01_Arquitectura", "02_Documentacion", "03_Diagramas", "04_OperacionesManuales"])
        self.assertEqual(list((self.infra / "01_Arquitectura").iterdir()), [])
        for doc in documentos.DOCUMENTOS:
            self.assertTrue(self.app.versiones(doc).is_dir())

    def test_trabajo_sin_010_infraestructura(self):
        otra = Path(self.tmp.name) / "otra"
        otra.mkdir()
        app = aplicacion.abrir("OTROAP", otra, self.proceso)
        self.assertEqual(app.trabajo, otra)
        self.assertTrue((otra / "02_Documentacion").is_dir())

    def test_recuerda_la_carpeta(self):
        self.assertEqual(aplicacion.carpeta_recordada(self.proceso, "demoap"), str(self.carpeta))

    def test_errores(self):
        with self.assertRaises(ValueError):
            aplicacion.abrir("CORTO", self.carpeta, self.proceso)
        with self.assertRaises(ValueError):
            aplicacion.abrir("DEMOAP", self.carpeta / "no_existe", self.proceso)


ETIQUETAS_PORTADA = {
    "general": ["Proyecto", "Aplicación", "Tracking code", "Versión del documento", "Líder técnico",
                "Responsable de infraestructura", "Clasificación"],
    "repositorio": ["Proyecto", "Aplicación", "Tracking code", "Repositorio", "Versión del documento",
                    "Responsable", "Última actualización", "Clasificación"],
    "compartidos": ["Proyecto", "Aplicación", "Tracking code", "Versión del documento", "Responsable",
                    "Clasificación"],
}


class PruebasPortada(Base):
    """La portada de las plantillas y de los datos de prueba sigue a los HTML de referencia."""

    def test_plantillas(self):
        self.crear_todo()
        for doc, etiquetas in ETIQUETAS_PORTADA.items():
            self.assertEqual([c["etiqueta"] for c in self.leer(doc)["portada"]], etiquetas, doc)

    def test_datos_de_prueba(self):
        for doc, etiquetas in ETIQUETAS_PORTADA.items():
            datos = documentos.cargar_documento(RAIZ / "pruebas" / "datos" / (doc + ".json"))
            self.assertEqual([c["etiqueta"] for c in datos["portada"]], etiquetas, doc)

    def test_proyecto_en_la_portada_generada(self):
        self.crear_todo()
        pagina = visor.generar_html(self.leer("general"))
        self.assertIn('"etiqueta": "Proyecto", "valor": "Proyecto de ejemplo"', pagina)


class PruebasPrevisualizar(Base):
    def test_no_crea_nada(self):
        otra = Path(self.tmp.name) / "nueva"
        (otra / "010_Infraestructura").mkdir(parents=True)
        p = aplicacion.previsualizar("NUEVAP", otra, self.proceso)
        self.assertTrue(p["detectado"])
        self.assertEqual(p["crear"], list(aplicacion.SUBCARPETAS))
        self.assertEqual(list((otra / "010_Infraestructura").iterdir()), [])
        self.assertFalse((self.proceso / "NUEVAP").exists())

    def test_con_carpetas_existentes(self):
        p = aplicacion.previsualizar("DEMOAP", self.carpeta, self.proceso)
        self.assertEqual(p["crear"], [])
        self.assertEqual(p["existentes"], list(aplicacion.SUBCARPETAS))

    def test_errores(self):
        with self.assertRaises(ValueError):
            aplicacion.previsualizar("DEMOAP", self.carpeta / "no_existe", self.proceso)


class PruebasCrear(Base):
    def test_plantillas_son_validas(self):
        self.crear_todo()
        for doc in documentos.DOCUMENTOS:
            problemas = validacion.validar(self.leer(doc))
            self.assertEqual([p for p in problemas if p["nivel"] == "error"], [], doc)
            pagina = visor.generar_html(self.leer(doc))
            self.assertIn("Organizacion de ejemplo", pagina)
            self.assertIn("DEMOAP", pagina)

    def test_no_se_crea_dos_veces_ni_pisa(self):
        self.crear_todo()
        with self.assertRaises(ValueError):
            self.crear_todo()

    def test_faltantes_solamente(self):
        aplicacion.crear_documentacion(self.app, DATOS)
        (self.app.actual / "compartidos.json").unlink()
        self.assertEqual(aplicacion.crear_documentacion(self.app, DATOS), ["compartidos"])

    def test_datos_obligatorios(self):
        with self.assertRaises(ValueError):
            aplicacion.crear_documentacion(self.app, {"aplicacion": "demo"})

    def test_valor_con_comillas(self):
        datos = dict(DATOS, aplicacion='de"mo')
        aplicacion.crear_documentacion(self.app, datos)
        self.assertEqual(self.leer("general")["aplicacion"], 'de"mo')


class PruebasVersiones(Base):
    def test_nombres(self):
        self.assertEqual(versiones.nombre_base(self.app, "general", "20260105-v01"), "20260105_demoap_general-v01")
        self.assertEqual(versiones.nombre_base(self.app, "repositorio", "0.2.3"), "demoap-repositorio-v0.2.3")
        self.assertEqual(versiones.siguiente(self.app, "general", DIA1), "20260105-v01")

    def test_primera_version(self):
        self.crear_todo()
        p = versiones.propuesta(self.app, DIA1)
        self.assertTrue(p["hay_cambios"])
        with self.assertRaises(ValueError):
            versiones.guardar_version(self.app, {"compartidos": "20260105-v01"}, DIA1)   # falta el tag
        r = versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        self.assertEqual(r["version_general"], "20260105-v01")
        self.assertEqual(len(r["imprimir"]), 3)
        carpeta = self.infra / "02_Documentacion" / "20260105-v01"
        self.assertTrue(carpeta.is_dir())
        base = self.app.versiones("general") / "20260105_demoap_general-v01"
        self.assertTrue(base.with_suffix(".html").is_file() and base.with_suffix(".json").is_file())
        pagina = base.with_suffix(".html").read_text(encoding="utf-8")
        self.assertIn("demoap-repositorio-v0.1.0.pdf", pagina)     # {{pdf_repositorio}} resuelto
        self.assertNotIn("Borrador", pagina)
        self.assertEqual(self.leer("general")["versiones_vigentes"],
                         {"repositorio": "0.1.0", "compartidos": "20260105-v01"})

    def test_sin_cambios_no_guarda(self):
        self.crear_todo()
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        self.assertFalse(versiones.propuesta(self.app, DIA1)["hay_cambios"])
        with self.assertRaises(ValueError):
            versiones.guardar_version(self.app, {}, DIA1)

    def test_cambio_en_uno_copia_los_otros_pdf(self):
        self.crear_todo()
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        carpeta = self.infra / "02_Documentacion" / "20260105-v01"
        for nombre in ("20260105_demoap_general-v01.pdf", "demoap-repositorio-v0.1.0.pdf",
                       "20260105_demoap_compartidos-v01.pdf"):
            (carpeta / nombre).write_bytes(b"pdf inventado")
        comp = self.leer("compartidos")
        comp["secciones"][0]["bloques"].append({"tipo": "parrafo", "id": "b1", "texto": "Texto nuevo."})
        self.escribir("compartidos", comp)
        p = versiones.propuesta(self.app, DIA2)
        self.assertTrue(p["documentos"]["compartidos"]["cambio"])
        self.assertFalse(p["documentos"]["repositorio"]["cambio"])
        r = versiones.guardar_version(self.app, {}, DIA2)
        self.assertEqual(r["version_general"], "20260106-v01")
        self.assertEqual(sorted(i["documento"] for i in r["imprimir"]), ["compartidos", "general"])
        self.assertEqual(r["copiados"], ["demoap-repositorio-v0.1.0.pdf"])
        nueva = self.infra / "02_Documentacion" / "20260106-v01"
        self.assertEqual(sorted(p.name for p in nueva.iterdir()), ["demoap-repositorio-v0.1.0.pdf"])
        # las versiones y carpetas anteriores no se tocan
        self.assertTrue((carpeta / "demoap-repositorio-v0.1.0.pdf").is_file())

    def test_correlativo_del_dia_y_no_sobrescribe(self):
        self.crear_todo()
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        comp = self.leer("compartidos")
        comp["secciones"][0]["bloques"].append({"tipo": "nota", "id": "b1", "texto": "Otro cambio."})
        self.escribir("compartidos", comp)
        r = versiones.guardar_version(self.app, {}, DIA1)
        self.assertEqual(r["version_general"], "20260105-v02")
        with self.assertRaises(ValueError):
            versiones.guardar_version(self.app, {"general": "20260105-v02"}, DIA1)

    def test_errores_de_validacion_bloquean(self):
        self.crear_todo()
        comp = self.leer("compartidos")
        comp["secciones"][0]["id"] = "Mal Id"
        self.escribir("compartidos", comp)
        with self.assertRaises(ValueError):
            versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        self.assertEqual(versiones.guardadas(self.app, "general"), [])

    def test_tag_invalido(self):
        self.crear_todo()
        with self.assertRaises(ValueError):
            versiones.guardar_version(self.app, {"repositorio": "20260105-v01"}, DIA1)


class PruebasImagenYTablas(Base):
    def poner_imagen(self, contenido):
        (self.app.actual / "imagenes").mkdir(exist_ok=True)
        (self.app.actual / "imagenes" / "diagrama.png").write_bytes(contenido)

    def test_cambio_de_imagen_por_contenido(self):
        self.crear_todo()
        gen = self.leer("general")
        gen["secciones"][0]["bloques"].append(
            {"tipo": "imagen", "id": "b1", "alto_mm": 50, "archivo": "diagrama.png"})
        self.escribir("general", gen)
        self.poner_imagen(b"contenido uno")
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        self.assertFalse(versiones.cambio_propio(self.app, "general", self.leer("general")))
        self.poner_imagen(b"contenido dos")           # mismo nombre, otro contenido
        self.assertTrue(versiones.cambio_propio(self.app, "general", self.leer("general")))
        r = versiones.guardar_version(self.app, {}, DIA2)
        self.assertEqual(r["version_general"], "20260106-v01")
        self.assertEqual([i["documento"] for i in r["imprimir"]], ["general"])

    def test_imagen_incrustada_en_la_version(self):
        self.crear_todo()
        gen = self.leer("general")
        gen["secciones"][0]["bloques"].append(
            {"tipo": "imagen", "id": "b1", "alto_mm": 50, "archivo": "diagrama.png"})
        self.escribir("general", gen)
        self.poner_imagen(b"\x89PNG inventado")
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        pagina = (self.app.versiones("general") / "20260105_demoap_general-v01.html").read_text(encoding="utf-8")
        self.assertIn("data:image/png;base64,", pagina)

    def test_guardar_version_borra_las_imagenes_sin_uso(self):
        self.crear_todo()
        carpeta = self.app.actual / "imagenes"
        carpeta.mkdir(exist_ok=True)
        (carpeta / "en-uso.png").write_bytes(b"\x89PNG uno")
        (carpeta / "reemplazada.png").write_bytes(b"\x89PNG dos")
        (carpeta / "otra-en-compartidos.png").write_bytes(b"\x89PNG tres")
        gen = self.leer("general")
        gen["secciones"][0]["bloques"].append({"tipo": "imagen", "id": "b1", "alto_mm": 50, "archivo": "en-uso.png"})
        self.escribir("general", gen)
        comp = self.leer("compartidos")
        comp["secciones"][0]["bloques"].append({"tipo": "imagen", "id": "b1", "alto_mm": 50, "archivo": "otra-en-compartidos.png"})
        self.escribir("compartidos", comp)
        r = versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        self.assertEqual(r["imagenes_borradas"], ["reemplazada.png"])
        self.assertEqual(sorted(p.name for p in carpeta.iterdir()), ["en-uso.png", "otra-en-compartidos.png"])
        pagina = (self.app.versiones("general") / "20260105_demoap_general-v01.html").read_text(encoding="utf-8")
        self.assertIn("data:image/png;base64,", pagina)             # la version ya lleva la imagen incrustada

    def test_imagenes_del_historial_no_se_borran_hasta_otro_guardado(self):
        self.crear_todo()
        carpeta = self.app.actual / "imagenes"
        carpeta.mkdir(exist_ok=True)
        (carpeta / "reemplazada.png").write_bytes(b"\x89PNG uno")
        (carpeta / "sin-uso.png").write_bytes(b"\x89PNG dos")
        gen = self.leer("general")
        gen["secciones"][0]["bloques"].append({"tipo": "imagen", "id": "b1", "alto_mm": 50, "archivo": "en-uso.png"})
        (carpeta / "en-uso.png").write_bytes(b"\x89PNG tres")
        self.escribir("general", gen)
        # el navegador dice que reemplazada.png sigue en su historial de deshacer
        r = versiones.guardar_version(self.app, {"repositorio": "0.1.0",
                                                 "imagenes_en_historial": ["reemplazada.png", "imagenes/en-uso.png", "../x.png"]}, DIA1)
        self.assertEqual(r["imagenes_borradas"], ["sin-uso.png"])
        self.assertEqual(sorted(p.name for p in carpeta.iterdir()), ["en-uso.png", "reemplazada.png"])
        # en un guardado posterior, ya fuera del historial, se borra
        gen = self.leer("general")
        gen["titulo_pagina"] = gen["titulo_pagina"] + " b"
        self.escribir("general", gen)
        r = versiones.guardar_version(self.app, {"imagenes_en_historial": ["en-uso.png"]}, DIA2)
        self.assertEqual(r["imagenes_borradas"], ["reemplazada.png"])
        self.assertEqual([p.name for p in carpeta.iterdir()], ["en-uso.png"])

    def test_configuracion_resaltar_consolas(self):
        self.crear_todo()
        self.assertEqual(aplicacion.cargar_config(self.app), {"resaltar_consolas": False, "tema": "arandano"})   # por defecto
        self.assertFalse(self.app.archivo_config.exists())
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        p = versiones.propuesta(self.app, DIA2)
        self.assertFalse(p["hay_cambios"])
        # cambiar la casilla marca los tres documentos como cambiados
        aplicacion.guardar_config(self.app, {"resaltar_consolas": True})
        self.assertEqual(self.app.archivo_config.parent, self.app.actual)
        p = versiones.propuesta(self.app, DIA2)
        self.assertEqual({d: x["cambio"] for d, x in p["documentos"].items()},
                         {"general": True, "repositorio": True, "compartidos": True})
        r = versiones.guardar_version(self.app, {"repositorio": "0.1.1"}, DIA2)
        self.assertEqual(sorted(i["documento"] for i in r["imprimir"]), ["compartidos", "general", "repositorio"])
        # cada version conserva como se veia
        nueva = (self.app.versiones("general") / "20260106_demoap_general-v01.html").read_text(encoding="utf-8")
        vieja = (self.app.versiones("general") / "20260105_demoap_general-v01.html").read_text(encoding="utf-8")
        self.assertIn('<body class="consolas-color">', nueva)
        self.assertNotIn("consolas-color\">", vieja.split("<style>")[0] + vieja.split("</style>")[1])
        self.assertFalse(versiones.propuesta(self.app, DIA2)["hay_cambios"])
        # y volver a desactivarla es otro cambio en los tres
        aplicacion.guardar_config(self.app, {"resaltar_consolas": False})
        self.assertTrue(all(x["cambio"] for x in versiones.propuesta(self.app, DIA2)["documentos"].values()))
        with self.assertRaises(ValueError):
            aplicacion.guardar_config(self.app, {"resaltar_consolas": "si"})
        with self.assertRaises(ValueError):
            aplicacion.guardar_config(self.app, {"otra": True})

    def test_tema_de_los_documentos(self):
        self.crear_todo()
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        self.assertFalse(versiones.propuesta(self.app, DIA2)["hay_cambios"])
        aplicacion.guardar_config(self.app, {"tema": "granada"})
        self.assertEqual(aplicacion.cargar_config(self.app)["tema"], "granada")
        p = versiones.propuesta(self.app, DIA2)
        self.assertEqual({d: x["cambio"] for d, x in p["documentos"].items()},
                         {"general": True, "repositorio": True, "compartidos": True})
        versiones.guardar_version(self.app, {"repositorio": "0.1.1"}, DIA2)
        nueva = (self.app.versiones("general") / "20260106_demoap_general-v01.html").read_text(encoding="utf-8")
        vieja = (self.app.versiones("general") / "20260105_demoap_general-v01.html").read_text(encoding="utf-8")
        self.assertIn('<body class="tema-granada">', nueva)
        self.assertIn("<body>", vieja)                      # cada version conserva como se veia
        guardado = json.loads((self.app.versiones("general") / "20260106_demoap_general-v01.json").read_text(encoding="utf-8"))
        self.assertEqual(guardado["configuracion"]["tema"], "granada")
        self.assertFalse(versiones.propuesta(self.app, DIA2)["hay_cambios"])
        aplicacion.guardar_config(self.app, {"tema": "arandano", "resaltar_consolas": True})   # ambos a la vez
        self.assertEqual(visor.clases_de(aplicacion.cargar_config(self.app)), "consolas-color")
        aplicacion.guardar_config(self.app, {"tema": "granada"})
        self.assertEqual(visor.clases_de(aplicacion.cargar_config(self.app)), "tema-granada consolas-color")
        with self.assertRaises(ValueError):
            aplicacion.guardar_config(self.app, {"tema": "inexistente"})
        self.app.archivo_config.write_text('{"tema": "otro", "resaltar_consolas": 3}', encoding="utf-8")
        self.assertEqual(aplicacion.cargar_config(self.app), {"resaltar_consolas": False, "tema": "arandano"})

    def test_archivo_de_imagen_sin_rutas(self):
        self.crear_todo()
        gen = self.leer("general")
        gen["secciones"][0]["bloques"].append(
            {"tipo": "imagen", "id": "b1", "alto_mm": 50, "archivo": "../secreto.png"})
        self.assertTrue(any("sin rutas" in p["mensaje"] for p in validacion.validar(gen)))

    def test_orden_de_filas_de_las_tablas_de_registro(self):
        self.crear_todo()
        comp = self.leer("compartidos")
        om = [s for s in comp["secciones"] if s["id"] == "operaciones-manuales"][0]["secciones"]
        clases = {s["id"]: (s["bloques"][0]["clase"], s["bloques"][0].get("nuevas_filas")) for s in om}
        self.assertEqual(clases["om-scripts"], ("registro", "arriba"))
        self.assertEqual(clases["om-entregas"], ("registro", "abajo"))
        self.assertEqual(clases["om-secretos"], ("registro", "abajo"))
        self.assertEqual(clases["om-usuarios"], ("estado", None))
        self.assertEqual(clases["om-credenciales"], ("estado", None))

    def test_validacion_de_nuevas_filas(self):
        comp = documentos.cargar_documento(RAIZ / "pruebas" / "datos" / "repositorio.json")

        def errores(doc):
            return [p["mensaje"] for p in validacion.validar(doc) if p["nivel"] == "error"]

        tabla = comp["secciones"][1]["secciones"][0]["bloques"][0]
        self.assertEqual(tabla["clase"], "registro")
        self.assertEqual(errores(comp), [])
        tabla["nuevas_filas"] = "al medio"
        self.assertTrue(any("arriba o abajo" in m for m in errores(comp)))
        tabla["clase"] = "estado"
        tabla["nuevas_filas"] = "abajo"
        self.assertTrue(any("solo va en las tablas de registro" in m for m in errores(comp)))

    def test_tabla_sin_filas(self):
        self.crear_todo()
        pagina = visor.generar_html(self.leer("compartidos"))
        self.assertIn('<td class="sinreg" colspan="5">Sin registros</td>', pagina)


class PruebasApi(Base):
    """Rutas del editor, con el servidor real en un hilo y datos inventados."""

    def setUp(self):
        super().setUp()
        import threading
        import servidor
        self.crear_todo()
        self.servidor = servidor
        servidor.ESTADO["app"] = self.app
        self.http = servidor.crear_servidor(0)
        self.puerto = self.http.server_address[1]
        threading.Thread(target=self.http.serve_forever, daemon=True).start()

    def tearDown(self):
        self.http.shutdown()
        self.http.server_close()
        self.servidor.ESTADO["app"] = None
        super().tearDown()

    def pedir(self, ruta, cuerpo=None):
        import urllib.error
        import urllib.request
        url = "http://127.0.0.1:%d%s" % (self.puerto, ruta)
        datos = None if cuerpo is None else json.dumps(cuerpo).encode("utf-8")
        peticion = urllib.request.Request(url, data=datos, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(peticion) as r:
                return r.status, r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8")

    def test_leer_y_guardar_borrador(self):
        codigo, texto = self.pedir("/api/documento/general")
        doc = json.loads(texto)
        self.assertEqual(codigo, 200)
        doc["secciones"].append({"id": "nueva", "titulo": "Nueva", "bloques": [], "secciones": []})
        codigo, texto = self.pedir("/api/documento/general", doc)
        self.assertEqual(codigo, 200)
        self.assertIn("cambio", json.loads(texto))
        self.assertEqual(self.leer("general")["secciones"][-1]["id"], "nueva")

    def test_guarda_borrador_aunque_tenga_errores(self):
        doc = self.leer("general")
        doc["secciones"][0]["id"] = "Mal Id"
        codigo, texto = self.pedir("/api/documento/general", doc)
        self.assertEqual(codigo, 200)
        self.assertTrue(any(p["nivel"] == "error" for p in json.loads(texto)["problemas"]))
        self.assertEqual(self.leer("general")["secciones"][0]["id"], "Mal Id")

    def test_rechaza_documento_incorrecto(self):
        self.assertEqual(self.pedir("/api/documento/general", {"documento": "repositorio", "formato": 1})[0], 400)
        self.assertEqual(self.pedir("/api/documento/general", [1, 2])[0], 400)

    PNG = (b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + (300).to_bytes(4, "big") + (100).to_bytes(4, "big")
           + b"\x08\x02\x00\x00\x00")

    def subir(self, contenido, nombre="image.png", seccion="descripcion"):
        return self.pedir("/api/imagen", {"datos": base64.b64encode(contenido).decode("ascii"),
                                          "nombre": nombre, "seccion": seccion})

    def test_subir_imagen_con_nombre_propio_y_hash(self):
        codigo, texto = self.subir(self.PNG)
        r = json.loads(texto)
        self.assertEqual(codigo, 200)
        self.assertEqual(r["sha256"], hashlib.sha256(self.PNG).hexdigest())
        self.assertEqual(r["archivo"], "imagen-descripcion-%s.png" % r["sha256"][:8])   # no "image.png"
        self.assertEqual((r["ancho_px"], r["alto_px"], r["alto_mm"]), (300, 100, 50.0))  # 150 mm de ancho
        self.assertEqual((self.app.actual / "imagenes" / r["archivo"]).read_bytes(), self.PNG)
        otra = json.loads(self.subir(self.PNG, "Mi diagrama.png")[1])
        self.assertTrue(otra["archivo"].startswith("mi-diagrama-"))                      # un nombre que dice algo se conserva
        self.assertEqual(json.loads(self.subir(self.PNG)[1])["archivo"], r["archivo"])   # mismo contenido, mismo archivo

    def test_subir_imagen_rechaza_lo_que_no_es_imagen(self):
        self.assertEqual(self.subir(b"%PDF-1.4 inventado", "x.png")[0], 400)             # se mira el contenido, no el nombre
        self.assertEqual(self.subir(b"")[0], 400)
        self.assertEqual(self.pedir("/api/imagen", {"datos": "no es base64!!", "nombre": "x.png"})[0], 400)
        self.assertEqual(self.subir(b'<svg xmlns="x" viewBox="0 0 400 200"></svg>', "d.svg")[0], 200)
        self.assertFalse(any((self.app.actual / "imagenes").glob("x*")))

    def test_imagen_sin_aplicacion_abierta(self):
        self.servidor.ESTADO["app"] = None
        self.assertEqual(self.subir(self.PNG)[0], 409)

    def test_problemas_con_referencia_al_elemento(self):
        doc = self.leer("general")
        doc["secciones"][0]["bloques"].append({"tipo": "imagen", "id": "b9", "alto_mm": 900})
        doc["portada"][0]["etiqueta"] = ""
        codigo, texto = self.pedir("/api/documento/general", doc)
        refs = [p["ref"] for p in json.loads(texto)["problemas"] if p["nivel"] == "error"]
        self.assertIn({"tipo": "bloque", "sid": doc["secciones"][0]["id"], "bid": "b9"}, refs)
        self.assertIn({"tipo": "portada", "indice": 0}, refs)

    def test_render_con_referencias(self):
        codigo, texto = self.pedir("/api/render/general", self.leer("general"))
        r = json.loads(texto)
        self.assertEqual(codigo, 200)
        self.assertIn('data-ref="s:descripcion"', r["src"])
        self.assertIn("Proyecto de ejemplo", json.dumps(r["cfg"]))

    def test_render_no_guarda(self):
        doc = self.leer("general")
        doc["secciones"] = []
        self.pedir("/api/render/general", doc)
        self.assertTrue(self.leer("general")["secciones"])

    def test_render_de_documento_roto(self):
        self.assertEqual(self.pedir("/api/render/general", {"documento": "general"})[0], 400)

    def test_marco_vacio_y_estaticos(self):
        codigo, texto = self.pedir("/hoja")
        self.assertEqual(codigo, 200)
        self.assertIn("window.FOLIUM = null", texto)
        self.assertEqual(self.pedir("/modelo.js")[0], 200)
        self.assertEqual(self.pedir("/estilos.css")[0], 404)       # solo se sirve incrustado
        self.assertEqual(self.pedir("/..%2fCLAUDE.md")[0], 404)

    def test_ids_fijos_vienen_de_las_versiones_guardadas(self):
        codigo, texto = self.pedir("/api/ids_fijos/general")
        self.assertEqual((codigo, json.loads(texto)["ids"]), (200, []))
        versiones.guardar_version(self.app, {"repositorio": "0.1.0"}, DIA1)
        ids = json.loads(self.pedir("/api/ids_fijos/general")[1])["ids"]
        self.assertIn(self.leer("general")["secciones"][0]["id"], ids)
        doc = self.leer("general")
        doc["secciones"].append({"id": "solo-borrador", "titulo": "X", "bloques": [], "secciones": []})
        self.pedir("/api/documento/general", doc)
        self.assertNotIn("solo-borrador", json.loads(self.pedir("/api/ids_fijos/general")[1])["ids"])

    def test_borrador_para_imprimir_es_el_documento_limpio(self):
        codigo, texto = self.pedir("/imprimir/borrador/general?sin_imprimir=1")
        self.assertEqual(codigo, 200)
        self.assertIn("<title>demoap_general_borrador</title>", texto)
        for marca in ("data-ref", "f-sel", "F0F1F5", "window.print"):
            self.assertNotIn(marca, texto)
        self.assertIn("window.print", self.pedir("/imprimir/borrador/general")[1])   # el boton si imprime
        doc = self.leer("general")
        doc["secciones"][0]["id"] = "Mal Id"
        self.pedir("/api/documento/general", doc)
        self.assertEqual(self.pedir("/imprimir/borrador/general")[0], 422)

    def test_sin_aplicacion_abierta(self):
        self.servidor.ESTADO["app"] = None
        self.assertEqual(self.pedir("/api/documento/general")[0], 409)

    def test_id_retirado_no_se_reutiliza(self):
        doc = self.leer("general")
        doc["ids_retirados"] = [doc["secciones"][0]["id"]]
        self.assertTrue(any("no se reutiliza" in m for m in
                            [p["mensaje"] for p in validacion.validar(doc)]))


class PruebasElegirCarpeta(Base):
    """Elegir la carpeta de la aplicacion, sin abrir el dialogo nativo."""

    def setUp(self):
        super().setUp()
        import os
        self.entorno = os.environ.get("DOC_RAIZ_TRABAJO")
        self.raiz = Path(self.tmp.name) / "raiz_trabajo"
        (self.raiz / "Aplicacion A" / "010_Infraestructura").mkdir(parents=True)
        (self.raiz / "aplicacion b").mkdir()
        (self.raiz / ".oculta").mkdir()
        (self.raiz / "archivo.txt").write_text("x", encoding="utf-8")
        os.environ["DOC_RAIZ_TRABAJO"] = str(self.raiz)

    def tearDown(self):
        import os
        if self.entorno is None:
            os.environ.pop("DOC_RAIZ_TRABAJO", None)
        else:
            os.environ["DOC_RAIZ_TRABAJO"] = self.entorno
        super().tearDown()

    def servidor_en_hilo(self):
        import threading
        import servidor
        http = servidor.crear_servidor(0)
        threading.Thread(target=http.serve_forever, daemon=True).start()
        self.addCleanup(http.server_close)
        self.addCleanup(http.shutdown)
        return servidor, http.server_address[1]

    def pedir(self, puerto, ruta, cuerpo=None, host=None):
        import urllib.error
        import urllib.request
        datos = None if cuerpo is None else json.dumps(cuerpo).encode("utf-8")
        cabeceras = {"Content-Type": "application/json"}
        if host:
            cabeceras["Host"] = host
        peticion = urllib.request.Request("http://127.0.0.1:%d%s" % (puerto, ruta), data=datos, headers=cabeceras)
        try:
            with urllib.request.urlopen(peticion) as r:
                return r.status, json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            with e:
                return e.code, json.loads(e.read().decode("utf-8"))

    def test_carpeta_inicial(self):
        import os
        import servidor
        self.assertEqual(servidor.estado_general()["carpeta_defecto"], str(self.raiz))
        os.environ.pop("DOC_RAIZ_TRABAJO")
        self.assertEqual(servidor.estado_general()["carpeta_defecto"], "")       # sin la variable, vacio

    def test_explorador_no_sale_de_la_raiz(self):
        import carpetas
        r = carpetas.listar(self.raiz)
        self.assertEqual((r["relativa"], r["padre"], r["carpetas"]), ("", None, ["Aplicacion A", "aplicacion b"]))
        r = carpetas.listar(self.raiz, "Aplicacion A")
        self.assertEqual((r["relativa"], r["padre"], r["carpetas"]), ("Aplicacion A", "", ["010_Infraestructura"]))
        r = carpetas.listar(self.raiz, "Aplicacion A/010_Infraestructura")
        self.assertEqual(r["padre"], "Aplicacion A")
        self.assertEqual(Path(r["ruta"]), (self.raiz / "Aplicacion A" / "010_Infraestructura").resolve())
        for mala in ("..", "../..", "Aplicacion A/../..", str(Path(self.tmp.name))):
            with self.assertRaises(ValueError, msg=mala):
                carpetas.listar(self.raiz, mala)
        with self.assertRaises(ValueError):
            carpetas.listar(self.raiz, "no-existe")

    def test_dialogo_nativo_simulado(self):
        import subprocess
        import carpetas
        llamadas = []

        def falso(codigo, salida):
            def ejecutar(args, **_):
                llamadas.append(args)
                return subprocess.CompletedProcess(args, codigo, salida, "")
            return ejecutar

        self.assertEqual(carpetas.elegir(self.raiz, falso(0, str(self.raiz / "aplicacion b"))), str(self.raiz / "aplicacion b"))
        self.assertEqual(llamadas[0][-2:], [str(self.raiz), carpetas.TITULO])      # initialdir y titulo
        self.assertEqual(carpetas.elegir(self.raiz, falso(0, "")), "")             # cancelado
        self.assertIsNone(carpetas.elegir(self.raiz, falso(carpetas.SIN_DIALOGO, "")))   # sin tkinter
        self.assertIn('"-topmost", True', carpetas.DIALOGO)

    def test_fuera_de_la_raiz_avisa_pero_deja_continuar(self):
        import os
        import carpetas
        dentro, fuera = self.raiz / "aplicacion b", self.carpeta
        self.assertFalse(carpetas.fuera_de_trabajo(dentro))
        self.assertTrue(carpetas.fuera_de_trabajo(fuera))
        servidor, puerto = self.servidor_en_hilo()
        codigo, r = self.pedir(puerto, "/api/previsualizar", {"tracking": "DEMOAP", "carpeta": str(fuera)})
        self.assertEqual((codigo, r["fuera_de_trabajo"], r["raiz_trabajo"]), (200, True, str(self.raiz)))
        codigo, r = self.pedir(puerto, "/api/previsualizar", {"tracking": "DEMOAP", "carpeta": str(dentro)})
        self.assertFalse(r["fuera_de_trabajo"])
        codigo, _ = self.pedir(puerto, "/api/abrir", {"tracking": "DEMOAP", "carpeta": str(fuera)})
        self.assertEqual(codigo, 200)                                               # se puede continuar
        servidor.ESTADO["app"] = None
        os.environ.pop("DOC_RAIZ_TRABAJO")
        self.assertFalse(carpetas.fuera_de_trabajo(fuera))                          # sin variable no hay aviso

    def test_rutas_solo_desde_este_equipo(self):
        import carpetas
        servidor, puerto = self.servidor_en_hilo()
        original = carpetas.elegir
        self.addCleanup(setattr, carpetas, "elegir", original)
        carpetas.elegir = lambda inicial: None                                      # sin tkinter
        self.assertEqual(self.pedir(puerto, "/api/examinar", {}), (200, {"disponible": False}))
        carpetas.elegir = lambda inicial: str(Path(inicial) / "aplicacion b")
        self.assertEqual(self.pedir(puerto, "/api/examinar", {}),
                         (200, {"disponible": True, "carpeta": str(self.raiz / "aplicacion b")}))
        codigo, r = self.pedir(puerto, "/api/carpetas?ruta=Aplicacion%20A")
        self.assertEqual((codigo, r["carpetas"]), (200, ["010_Infraestructura"]))
        self.assertEqual(self.pedir(puerto, "/api/carpetas?ruta=..")[0], 400)
        # otra pagina que llegue por un nombre que no es localhost no puede abrir el dialogo
        self.assertEqual(self.pedir(puerto, "/api/examinar", {}, host="ejemplo.test:80")[0], 403)
        self.assertEqual(self.pedir(puerto, "/api/carpetas", host="ejemplo.test")[0], 403)
        self.assertTrue(servidor.es_local("127.0.0.1", "localhost:8765"))
        self.assertTrue(servidor.es_local("127.0.0.1", "127.0.0.1:8765"))
        self.assertFalse(servidor.es_local("192.168.1.5", "localhost"))


class PruebasServidor(unittest.TestCase):
    def test_escucha_solo_en_local(self):
        import servidor
        s = servidor.crear_servidor(0)
        try:
            self.assertEqual(s.server_address[0], "127.0.0.1")
        finally:
            s.server_close()


if __name__ == "__main__":
    unittest.main(verbosity=1)
