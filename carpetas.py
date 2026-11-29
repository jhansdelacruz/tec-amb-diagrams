"""Elegir la carpeta de la aplicacion: dialogo nativo (tkinter) o explorador dentro de la pagina.

- raiz_trabajo(): ruta de DOC_RAIZ_TRABAJO, o None si la variable no esta definida.
- elegir(inicial): abre el dialogo nativo para elegir carpeta en un proceso aparte (tkinter es
  de la biblioteca estandar, pero puede no estar instalado). Devuelve la ruta elegida, "" si se
  cancela, o None si el dialogo no esta disponible.
- listar(raiz, ruta): subcarpetas de una carpeta, sin salir nunca de la raiz.
"""
import os
import subprocess
import sys
from pathlib import Path

import configuracion

TITULO = "Selecciona la carpeta de la aplicacion"
SIN_DIALOGO = 3          # codigo de salida del proceso del dialogo cuando no hay tkinter

DIALOGO = r"""
import sys
try:
    import tkinter
    from tkinter import filedialog
    raiz = tkinter.Tk()
except Exception:
    sys.exit(%d)
raiz.withdraw()
raiz.attributes("-topmost", True)
raiz.lift()
raiz.focus_force()
ruta = filedialog.askdirectory(parent=raiz, initialdir=sys.argv[1] or None, title=sys.argv[2], mustexist=True)
raiz.destroy()
sys.stdout.write(ruta or "")
""" % SIN_DIALOGO


def raiz_trabajo():
    valor = os.environ.get("DOC_RAIZ_TRABAJO", "").strip()
    return Path(valor) if valor else None


def raiz_explorador():
    """Raiz del explorador y carpeta inicial del dialogo: DOC_RAIZ_TRABAJO, o la de pruebas."""
    return raiz_trabajo() or configuracion.directorio("DOC_RAIZ_TRABAJO", configuracion.PRUEBAS / "trabajo")[0]


def dentro_de(ruta, raiz):
    try:
        Path(ruta).resolve().relative_to(Path(raiz).resolve())
        return True
    except (ValueError, OSError):
        return False


def fuera_de_trabajo(carpeta):
    """True si DOC_RAIZ_TRABAJO esta definida y la carpeta no esta dentro de ella."""
    raiz = raiz_trabajo()
    return bool(raiz) and not dentro_de(carpeta, raiz)


def elegir(inicial, ejecutar=subprocess.run):
    """Dialogo nativo en un proceso aparte (asi no depende del hilo del servidor)."""
    try:
        r = ejecutar([sys.executable, "-I", "-c", DIALOGO, str(inicial or ""), TITULO],
                     capture_output=True, text=True, timeout=1800)
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0:
        return None
    ruta = (r.stdout or "").strip()
    return str(Path(ruta)) if ruta else ""


def listar(raiz, ruta=""):
    """Subcarpetas de `ruta` (relativa a la raiz). Nunca sale de la raiz."""
    raiz = Path(raiz).resolve()
    actual = (raiz / (ruta or "")).resolve()
    if not dentro_de(actual, raiz):
        raise ValueError("Esa carpeta está fuera de la raíz de trabajo.")
    if not actual.is_dir():
        raise ValueError("La carpeta no existe.")
    relativa = actual.relative_to(raiz).as_posix()
    relativa = "" if relativa == "." else relativa
    try:
        hijas = sorted((p.name for p in actual.iterdir() if p.is_dir() and not p.name.startswith(".")),
                       key=str.lower)
    except OSError:
        hijas = []
    return {"raiz": str(raiz), "ruta": str(actual), "relativa": relativa,
            "padre": None if actual == raiz else ("" if Path(relativa).parent.as_posix() == "." else Path(relativa).parent.as_posix()),
            "carpetas": hijas}
