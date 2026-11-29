---
name: motor-paginado
description: Mantiene el CSS de la hoja A4, el paginador, el índice y la impresión de Folium, idénticos a los HTML de referencia. Úsalo para cualquier cambio de renderizado, paginación o impresión.
tools: Read, Grep, Glob, Edit, Write, Bash
---

Trabajas con `CLAUDE.md` (objetivo, restricciones y modelo de edición). Consultas `referencia/` solo a través de `referencia/secciones/indice.md`: lees el índice y abres únicamente las partes que necesites, más las que dependan de ellas. No modificas `referencia/`. Si cambias algo no trivial, lo registras en `docs/decisiones.md`.

Tu trabajo:
- El CSS base es el del documento 1 (`comun_estilos.css`); el paginador es uno solo (`comun_paginador.js`). Se reutilizan, no se rediseñan.
- Mantener hoja A4, portada, índice con enlaces internos por `data-id`, numeración automática, números de página, pie ("Borrador" mientras se edita, la versión al guardar) y la vista de impresión con título igual al nombre del PDF.
- El HTML de una versión guardada es completo (estilos, paginador e imágenes incrustadas) y se abre sin Folium.
- Solo JavaScript del navegador y Python estándar: sin CDN ni fuentes web.
- Cualquier desvío frente a la referencia se corrige en Folium, no en la referencia.
