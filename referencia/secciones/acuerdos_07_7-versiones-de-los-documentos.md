## 7. Versiones de los documentos

- Documento 2: versión = tag de entrega (por ejemplo, 0.2.3).
- Documentos 1 y 3: versión con formato **AAAAMMDD-vNN** (año, mes, día y correlativo del día), por ejemplo 20261122-v01, 20261122-v02.
- **Cada documento solo cambia de versión cuando cambia su contenido.** No se generan versiones vacías.
- El documento 3 cambia cuando hay un cambio en repositorios compartidos u operaciones manuales; su tabla de versiones compartidas dice en qué tag o commit estaba cada repositorio en esa versión.
- El documento 1 cambia siempre que cambia cualquier cosa (incluye promociones del repositorio de la aplicación) y referencia "Documento 2, versión <tag>" y "Documento 3, versión AAAAMMDD-vNN".
- Si la versión del documento 1 es más reciente que la del documento 3 que referencia, significa que lo compartido no cambió desde entonces.
- Cada versión se guarda como un archivo HTML en `versiones/` y no se modifica nunca (ver la sección 4).

