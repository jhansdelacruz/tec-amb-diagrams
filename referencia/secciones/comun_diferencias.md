Diferencias frente al CSS y al paginador comunes (tomados del documento 1).

## CSS doc2

--- doc1
+++ doc2
@@ -49,0 +50 @@
+h2.sin-num{padding-left:0}                                                                           /* subsecciones sin numeracion: pegadas al margen */

## Paginador doc2

--- doc1
+++ doc2
@@ -3 +3 @@
-  const MM = 96/25.4, CH = 247*MM, DOC='nexhub · Documento general de la aplicación · 20261122-v01';
+  const MM = 96/25.4, CH = 247*MM, DOC='nexhub · Repositorio de la aplicación · 0.2.3';
@@ -8 +8 @@
-  let n1=0,n2=0; const tocItems=[];
+  let n1=0,n2=0,hijasSinNum=false; const tocItems=[];
@@ -10,2 +10,2 @@
-    if(el.tagName==='H1'){ n2=0; if(el.hasAttribute('data-anexo')){ el._num=''; } else { n1++; el._num=n1+'.'; } }
-    else if(el.tagName==='H2'){ n2++; el._num=String.fromCharCode(96+n2)+')'; }
+    if(el.tagName==='H1'){ n2=0; hijasSinNum=el.hasAttribute('data-sin-num-hijas'); if(el.hasAttribute('data-anexo')){ el._num=''; } else { n1++; el._num=n1+'.'; } }
+    else if(el.tagName==='H2'){ if(hijasSinNum){ el._num=''; el.classList.add('sin-num'); } else { n2++; el._num=String.fromCharCode(96+n2)+')'; } }
@@ -125 +125 @@
-    '<p class="t36">Documento general de la aplicación</p>'+
+    '<p class="t36">Repositorio de la aplicación</p>'+
@@ -130,3 +130,4 @@
-    '<p class="fld"><b>Versión del documento:</b> 20261122-v01</p>'+
-    '<p class="fld"><b>Líder técnico:</b> [Nombre] · [correo o canal]</p>'+
-    '<p class="fld"><b>Responsable de infraestructura:</b> Jhans De La Cruz · [correo]</p>'+
+    '<p class="fld"><b>Repositorio:</b> cgs-infrapl-cpe-nexhub-resources-wl</p>'+
+    '<p class="fld"><b>Versión del documento:</b> 0.2.3</p>'+
+    '<p class="fld"><b>Responsable:</b> Jhans De La Cruz</p>'+
+    '<p class="fld"><b>Última actualización:</b> 22/11/2026</p>'+

## CSS doc3

--- doc1
+++ doc3
@@ -123,7 +122,0 @@
-
-/* ---------- espacio reservado para diagramas (se reemplaza por la imagen exportada de draw.io) ---------- */
-.diag{width:150mm;border:1pt dashed var(--line);background:var(--soft);padding:5mm 6mm;margin:4pt 0 10pt;
-  display:flex;flex-direction:column;justify-content:center;color:var(--muted)}
-.diag .dt{font-weight:bold;font-size:10pt;color:var(--brand);margin:0 0 3pt;text-align:center}
-.diag .ds{font-size:8pt;line-height:1.45;margin:0;text-align:center}
-.diag .ds code{font-size:7.5pt;background:none;padding:0}

## Paginador doc3

--- doc1
+++ doc3
@@ -3 +3 @@
-  const MM = 96/25.4, CH = 247*MM, DOC='nexhub · Documento general de la aplicación · 20261122-v01';
+  const MM = 96/25.4, CH = 247*MM, DOC='nexhub · Repositorios compartidos y cambios manuales · 20261122-v01';
@@ -125 +125 @@
-    '<p class="t36">Documento general de la aplicación</p>'+
+    '<p class="t36">Repositorios compartidos y cambios manuales</p>'+
@@ -131,2 +131 @@
-    '<p class="fld"><b>Líder técnico:</b> [Nombre] · [correo o canal]</p>'+
-    '<p class="fld"><b>Responsable de infraestructura:</b> Jhans De La Cruz · [correo]</p>'+
+    '<p class="fld"><b>Responsable:</b> Jhans De La Cruz</p>'+

