## 8. Flujo de actualización

1. Primero el documento del detalle:
   - Cambio en repositorio compartido u operación manual: documento 3 (recurso, celda de su tabla de versiones y nueva versión AAAAMMDD-vNN).
   - Nuevo tag de entrega: documento 2 (inventario, historial y versión = tag).
2. Al final el documento 1: lo que corresponda (tag por ambiente del repositorio de la aplicación, referencia "Documento 2, versión <tag>" o "Documento 3, versión AAAAMMDD-vNN", exposición, cadenas) y su propia nueva versión AAAAMMDD-vNN.
3. Una promoción de un tag ya entregado (por ejemplo, a PRO) solo cambia el documento 1.

Para ver el pasado: abrir el HTML guardado del documento 1 de esa fecha; ahí dice qué versión del documento 2 (tag) y del documento 3 (AAAAMMDD-vNN) abrir, y esos HTML están en `versiones/`. Comparar dos versiones de un mismo documento (filas agregadas, quitadas y celdas cambiadas) queda para una fase posterior de Folium.

