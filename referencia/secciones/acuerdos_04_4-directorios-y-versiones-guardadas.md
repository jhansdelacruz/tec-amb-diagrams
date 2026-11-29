## 4. Directorios y versiones guardadas

Folium usa dos directorios, con variables propias (distintas de las de Focus Flow), por ejemplo `DOC_RAIZ_TRABAJO` y `DOC_RAIZ_PROCESO`.

**Directorio de trabajo** (compartido con el equipo; sigue mi convención de nombres):

```
…/010_Nexhub/                              lo abro yo
└── 010_Infraestructura/                   directorio de trabajo por defecto de Folium
    ├── 01_Arquitectura/                   mío; Folium no lo toca (lo enlazo yo por SharePoint)
    │   └── 20261005_nexhub_arquitectura-v1/   Excel, diagrama, otros archivos y correo de aprobación
    ├── 02_Documentacion/                  lo crea Folium
    │   └── 20261122-v01/                  una carpeta por versión del documento 1, con los tres PDF
    │       ├── 20261122_nexhub_general-v01.pdf
    │       ├── nexhub-repositorio-v0.2.3.pdf
    │       └── 20261122_nexhub_compartidos-v01.pdf
    ├── 03_Diagramas/                      lo crea Folium; mis diagramas (.drawio e imagen)
    └── 04_OperacionesManuales/            lo crea Folium; lo que envía el equipo para aplicar a mano
        ├── RITM0045077/                   una carpeta por ticket, archivos numerados en orden de ejecución
        │   ├── 01_20261119_previo_eliminar_tabla_reportes.sql
        │   └── 02_20261119_nexhub_esquemas_reportes_auditoria.sql
        └── JNTK20261120-01/                operación sin ticket: JNTK + fecha + correlativo del día
            └── 01_20261120_ajuste_catalogo.json
```

**Directorio de proceso** (privado; interno de Folium, nombres fijos y simples):

```
DOC_RAIZ_PROCESO/<TRACKING_CODE>/
├── actual/                                datos de edición de los tres documentos
└── versiones/
    ├── general/
    ├── repositorio/
    └── compartidos/                       un HTML por versión, con el mismo nombre que su PDF
```

**Cómo se abre una aplicación:**

- Al iniciar, indico el tracking code y la carpeta de la aplicación (por ejemplo `…/010_Nexhub`). Folium toma `…/010_Nexhub/010_Infraestructura/` como directorio de trabajo y recuerda la asociación.
- En proceso, construye la ruta sola: `DOC_RAIZ_PROCESO/<TRACKING_CODE>/`.
- Siempre hay un solo tracking code activo; para otro, se abre ese otro.
- Si faltan `02_Documentacion/`, `03_Diagramas/` o `04_OperacionesManuales/`, los crea. Nunca crea, renombra ni modifica otras carpetas del directorio de trabajo.
- Si todavía no hay documentos, ofrece "Crear documentación": pide los datos de la portada (proyecto, aplicación, responsable, líder técnico) y crea los tres documentos con sus secciones vacías. El proyecto (Nube, Helios…) es un dato de la portada, no una carpeta.

**Nombres (convención propia):**

- Carpetas contenedoras: `[NN]_PascalCase`. Archivos: minúsculas, palabras con guion bajo, sin tildes ni ñ; con fecha `AAAAMMDD_nombre`, sin fecha `palabraclave-nombre`, con versión `-vNN` al final.
- Versión de los documentos 1 y 3: `AAAAMMDD-vNN` (por ejemplo `20261122-v01`; el correlativo del día es `vNN`). Documento 2: el tag (`0.2.3`).
- PDF: `20261122_nexhub_general-v01.pdf`, `20261122_nexhub_compartidos-v01.pdf`, `nexhub-repositorio-v0.2.3.pdf` (los puntos del tag se conservan para que coincida con el repositorio).
- Carpeta de versión en `02_Documentacion/`: la versión del documento 1 (`20261122-v01`).

- **Raíz de trabajo:** lo que ven los compañeros. Solo documentos terminados (PDF) y los archivos de apoyo que tiene sentido compartir. No ve el proceso.
- **Raíz de proceso:** privada. Datos de edición, HTML de cada versión (con sus datos incrustados, para reabrir, restaurar y comparar versiones).
- **Carpeta de PDF por versión:** contiene los tres PDF de ese momento, aunque el 2 o el 3 no hayan cambiado (copia de su último PDF). Cada PDF conserva su nombre y versión. Como están juntos, el documento 1 nombra a los otros dos como texto, sin enlace. Las carpetas de PDF nunca se modifican.
- **Comparar versiones:** yo, desde Folium con la raíz de proceso; los compañeros, abriendo los PDF de dos carpetas de versión.
- **Arquitectura del arquitecto:** el diagrama se pega en el documento (queda incrustado) y el documento enlaza, por SharePoint, la carpeta de esa versión en `01_Arquitectura/`, con el Excel, los demás archivos y el correo de aprobación.
- **Diagramas propios:** un archivo por diagrama, sin versión en el nombre, que se sobrescribe al editarlo. No hace falta versionarlo: cada versión del documento conserva incrustada la imagen de ese día, y SharePoint guarda el historial del archivo. Al cambiar un diagrama, se vuelve a pegar en Folium.
- Cada versión guardada es un HTML completo e inmutable: lleva sus estilos, sus datos y **sus diagramas incrustados** (no enlazados), y se abre sin Folium. Nunca se modifica ni se sobrescribe. El PDF se genera desde ese HTML y se guarda en la carpeta de versión de la raíz de trabajo.
- Nunca borrar, renombrar ni mover carpetas o archivos ya enlazados (por ejemplo, una versión en `01_Arquitectura/`): las versiones antiguas del documento quedarían con enlaces rotos.
- Enlaces a archivos y repositorios: siempre URL, nunca rutas relativas.
- **Los únicos enlaces a un tag o commit de los repositorios compartidos están en la tabla de versiones (sección 2 del documento 3).** Aparte, el nombre de cada repositorio al inicio de su sección enlaza a la página del repositorio (ese enlace no cambia nunca). En el resto del documento los archivos del repositorio se nombran como texto: con el tag o commit de la sección 2 y la ruta se llega a cualquier archivo tal como estaba en esa versión.
- OpenAPI e ingress no se guardan en ninguna de las dos raíces: lo que envía el equipo queda como evidencia en el ticket, y lo desplegado, en el repositorio (el OpenAPI con su versión en el nombre del archivo dentro del tag; el ingress, en el commit).
- Las network policies no tienen anexo externo: se documentan en el anexo A del documento 3 (ver Documento 3).

