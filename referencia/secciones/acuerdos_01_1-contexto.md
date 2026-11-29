## 1. Contexto

- Trabajo en el equipo de infraestructura de Santander. No soy arquitecto: documento lo que implemento y despliego, no las decisiones de arquitectura.
- Organización: **Proyecto → Aplicación (tracking code de seis caracteres)**. Ejemplo: proyecto Nube con las aplicaciones nexhub, nhsftp y nhdata; proyecto Helios con pltint.
- Tres ambientes: **DEV, PRE y PRO**.
- Tres cuentas AWS por ambiente: **EKS, Workload y Data** (nueve cuentas en total).
- La documentación vive en un directorio por aplicación (en OneDrive), nunca dentro de los repositorios de infraestructura.
- Se edita en **Folium**, una aplicación local propia, que guarda cada versión de cada documento como un archivo **HTML** completo e inmutable; el PDF se genera a mano desde Edge. Ver la sección 4.

