# Folium

Soy Jhans, de infraestructura en Banco Santander. Folium es una herramienta web local para editar y publicar la documentación de infraestructura de cada **aplicación**, que se identifica con un tracking code de 6 caracteres (por ejemplo, NEXHUB).

El análisis ya está hecho y aprobado. No lo repitas ni busques inconsistencias: construye sobre este archivo y sobre `referencia/`.

## Objetivo final (el panorama completo)

Quiero saber en todo momento qué tiene desplegado cada aplicación en DEV, PRE y PRO, y en qué versión. Para eso, cada aplicación tiene tres documentos que forman un solo conjunto:

1. **Documento general:** es la entrada. Resume la aplicación, sus cuentas, el flujo de tráfico y las cadenas de acceso, e indica el tag desplegado en cada ambiente y la versión vigente de los otros dos documentos.
2. **Repositorio de la aplicación:** es el espejo de su repositorio Terraform. Tiene el inventario de recursos y el historial por tag de entrega.
3. **Compartidos y manuales:** lo que la aplicación tiene fuera de su repositorio, es decir, en los repositorios compartidos (EKS, Flux, Workload, Data) y en las operaciones manuales. Tiene la tabla de versiones de esos repositorios y el anexo de network policies.

Folium sirve para mantener esos tres documentos sin esfuerzo:

- edito solo lo que cambió;
- cada versión queda guardada como HTML inmutable;
- el PDF sale idéntico a los HTML de referencia;
- cualquier compañero de infraestructura lo entiende sin Folium.

Toda decisión técnica debe servir a este objetivo.


## 1. Referencias

- Los tres HTML de `referencia/` son el **diseño y el contenido exactos** de cada documento: hoja A4, CSS, paginador, portada, índice con enlaces, pie, tablas con sus anchos (`data-w`, en mm), estados por color y enlaces internos por identificador estable (`data-id`). Folium debe producir HTML equivalentes. Reutiliza su CSS y su paginador; no los rediseñes.
- `acuerdos_documentacion_infraestructura.md` explica las reglas detrás del contenido: versiones, directorios, convención de nombres y flujo de actualización.
- En los HTML, lo que va entre corchetes (`[Nombre]`, `[fecha]`) es de muestra. Los recuadros punteados `.diag` marcan el lugar de una imagen de diagrama. El recuadro "Modelo de una entrega futura" del documento 2 solo muestra el formato de una entrega; no va en un documento real.

## 2. Leer por partes (solo para ahorrar tokens)

Dividir los archivos es solo una comodidad para no gastar tokens. **No reemplaza la visión de conjunto:** el objetivo final y este `CLAUDE.md` son el panorama que siempre debes tener presente.

- Crea un script simple, `herramientas/dividir_referencia.py`, solo con la biblioteca estándar. Debe separar:
  - Los acuerdos, en un archivo por sección `##`.
  - El CSS y el paginador de los HTML, una sola vez, porque son iguales en los tres.
  - El contenido de cada documento, en un archivo por título 1 (`h1`).
- Todo queda en `referencia/secciones/`, fuera de git como el resto de `referencia/`.
- El script también genera `referencia/secciones/indice.md`, con una entrada por archivo que indica:
  - de qué documento es;
  - los títulos que contiene (h1, h2 y h3);
  - su tamaño.
- Para trabajar, lee primero el índice y abre solo las partes que necesites. Si un cambio en una parte afecta a otras, ábrelas también. Por ejemplo:
  - las versiones del documento 1 dependen de las del 2 y del 3;
  - los estados y los anchos de tabla son comunes a los tres documentos.
- Vuelve a leer un archivo completo solo si te lo pido. Si cambio algo en `referencia/`, vuelve a ejecutar el script.

## 3. Restricciones (laptop del banco)

- No puedo instalar nada: nada de pip, npm, CDN ni fuentes web. Usa solo Python con la biblioteca estándar y JavaScript del navegador. Uso Windows, PowerShell y Edge, sin permisos de administrador.
- Folium se ejecuta como un servidor local de Python en localhost (igual que mi otra herramienta, Focus Flow), pero es un proyecto separado.
- El código (variables, comentarios y mensajes de scripts) va sin tildes, sin ñ y sin caracteres especiales. La interfaz y los documentos van en español bien escrito.
- Scripts simples, fáciles de leer, sin adornos (barras, iconos, colores).
- Ningún dato real en el código, las pruebas ni los commits. Si necesitas datos de prueba, invéntalos.
- Nunca se guardan contraseñas ni valores de secretos; solo dónde están.

## 4. Directorios

Hay dos raíces y cada una tiene su variable: `DOC_RAIZ_TRABAJO` y `DOC_RAIZ_PROCESO`.

- **Directorio de trabajo**, por ejemplo `…/010_Nexhub/010_Infraestructura/`, que el resto del equipo ve en SharePoint:
  - `01_Arquitectura/` es mío. Folium no lo toca.
  - Folium crea `02_Documentacion/`, `03_Diagramas/` y `04_OperacionesManuales/` si no existen. **No crea, mueve ni modifica nada más.**
- **Directorio de proceso** (privado): `DOC_RAIZ_PROCESO/<TRACKING>/actual/`, con un JSON por documento que se pueda corregir a mano, y `DOC_RAIZ_PROCESO/<TRACKING>/versiones/{general,repositorio,compartidos}/`, con un HTML por versión.
- Folium trabaja con una sola aplicación activa a la vez.

## 5. Versiones y publicación

- El documento 2 usa como versión el tag de entrega del repositorio (por ejemplo `0.2.3`); ese tag lo escribo yo. Los documentos 1 y 3 usan `AAAAMMDD-vNN`, y Folium sugiere el siguiente `vNN` del día.
- Un documento solo cambia de versión cuando cambia su contenido. El documento 1 lleva escritas las versiones vigentes del 2 y del 3.
- La versión se crea con un botón "Guardar versión" y nunca sobrescribe una existente. Al guardar:
  - Se crea un HTML completo, con estilos, paginador e imágenes incrustadas, que se abre sin Folium.
  - Se crea la carpeta `02_Documentacion/<versión del documento 1>/`, donde van los tres PDF. Si el documento 2 o el 3 no cambiaron, se copia su último PDF desde la carpeta anterior.
  - Se abre la vista de impresión de Edge, con el título igual al nombre del PDF. Yo guardo el PDF a mano. Recuérdame activar "Gráficos de fondo".
- Nombres de los PDF: `20261122_nexhub_general-v01.pdf`, `nexhub-repositorio-v0.2.3.pdf` y `20261122_nexhub_compartidos-v01.pdf`.
- Mientras edito, el pie de página dice "Borrador" en lugar de la versión.
- Todos los enlaces son URL; las URL de SharePoint las pego yo. Los diagramas se pegan como imagen y su fuente `.drawio` vive en `03_Diagramas/`.

## 6. Modelo de edición

- Cada documento es un árbol abierto de secciones con bloques: párrafo, nota, nota destacada, tabla e imagen. La numeración, el índice, los números de página y los enlaces internos se recalculan solos.
- Cada tabla tiene columnas tipadas: ancho, texto, identificador (en Consolas) o estado.
  - Los anchos de una tabla deben sumar 150 mm; avisa si no es así.
  - Los estados se eligen de una lista configurable y el color sale del texto, como en los HTML.
- Hay dos tipos de tabla:
  - **De estado:** muestran solo lo vigente.
  - **De registro:** acumulan filas (scripts y cargas, entregas de credenciales, secretos recibidos).
- Las secciones de las cuentas Workload y Data del documento 3 son opcionales por aplicación.
- Guarda los datos de forma que más adelante se puedan comparar dos versiones.

## 7. Forma de trabajo

- Trabajamos por fases. Muéstrame el resultado de cada una y espera mi visto bueno antes de seguir.
  - **Fase 0:** el servidor arranca en mi laptop, Edge muestra uno de los HTML de referencia servido por Folium y el PDF sale con las fuentes, los colores, la portada y los enlaces internos bien.
  - **Fase 1:**
    - abrir una aplicación (tracking code y carpeta);
    - crear las carpetas que falten;
    - cargar los tres JSON de `actual/`; si no existen, usar "Crear documentación", que pide los datos de la portada;
    - mostrar el visor A4, guardar la versión y abrir la impresión.
  - **Fase 2:** editar dentro de Folium: secciones, filas, columnas, estados de una lista, pegar imágenes y validaciones.
  - **Fase 3:** comparar dos versiones de un documento.
- Antes de un cambio grande, explícamelo en pocas líneas y espera mi visto bueno. Los cambios pequeños hazlos directamente.
- Registra en `docs/decisiones.md` cada decisión nueva y su motivo, en una o dos líneas.
- No modifiques los archivos de `referencia/`.