# Acuerdos: documentación de infraestructura por aplicación

Fuente de verdad del **contenido** de los tres documentos de infraestructura de cada aplicación. **Folium** es la herramienta propia con la que se editan y publican. Solo incluye lo vigente.

> Este archivo contiene datos reales del banco (sección 9). No se sube a repositorios: va en `.gitignore`.

## 1. Contexto

- Trabajo en el equipo de infraestructura de Santander. No soy arquitecto: documento lo que implemento y despliego, no las decisiones de arquitectura.
- Organización: **Proyecto → Aplicación (tracking code de seis caracteres)**. Ejemplo: proyecto Nube con las aplicaciones nexhub, nhsftp y nhdata; proyecto Helios con pltint.
- Tres ambientes: **DEV, PRE y PRO**.
- Tres cuentas AWS por ambiente: **EKS, Workload y Data** (nueve cuentas en total).
- La documentación vive en un directorio por aplicación (en OneDrive), nunca dentro de los repositorios de infraestructura.
- Se edita en **Folium**, una aplicación local propia, que guarda cada versión de cada documento como un archivo **HTML** completo e inmutable; el PDF se genera a mano desde Edge. Ver la sección 4.

## 2. Repositorios

| Repositorio | Cantidad | Versionado | Despliega en |
|---|---|---|---|
| Repositorio de la aplicación | Uno solo para los tres ambientes | Tags; el mismo tag viaja de DEV a PRE y PRO | Una sola cuenta: Workload o Data |
| EKS compartido (Terraform) | Uno por ambiente | Tags propios por ambiente | Cuenta EKS |
| Flux | Uno por ambiente | Sin tags: commit y fecha | Clúster EKS |
| Workload compartido | Uno por ambiente | Tags propios por ambiente | Cuenta Workload |
| Data compartido | Uno por ambiente | Tags propios por ambiente | Cuenta Data |

- Todos los repositorios, excepto Flux, son **Terraform** y crean recursos en AWS. Flux crea recursos dentro del clúster y no se versiona con tags.
- Los repositorios compartidos sirven a varios proyectos; un tag puede traer cambios de otros proyectos. Solo se documenta lo de la aplicación.
- En las cuentas donde no despliega el repositorio de la aplicación solo hay piezas de apoyo (por ejemplo, el rol que se asume), creadas en el compartido de esa cuenta.

### Cómo se generan los tags (todos los repositorios Terraform)

- La rama `release/X.Y.Z` genera un tag `X.Y.Z-rc.N` en cada integración a esa rama.
- El tag final se genera al integrar a main y lo define el **tipo de cambio en el nombre del PR**, no el nombre de la rama:
  - **patch:** el tag final coincide con la rama (release/0.0.10 → 0.0.10).
  - **minor:** sube la versión menor (release/0.0.10 → 0.1.0).
  - **major:** sube la versión mayor (release/0.0.10 → 1.0.0).
- Una rama release puede quedar inestable y abandonada; luego otro cambio puede integrarse directo a main con patch y generar un tag nuevo.
- Recursos creados con módulos: se documenta lo que se declara, no lo que el módulo crea por dentro; si algo interno puede confundir a otra persona, se menciona en el propósito o la nota.
- Por eso: los tags RC no se documentan; solo los tags finales. Un RC en proceso de un repositorio compartido se indica en la tabla de versiones del documento 3.

## 3. Los tres documentos por aplicación

### Documento 1: General
Responde: ¿qué es esta aplicación y cómo está hoy? Es el documento de entrada.

Ver `ejemplo_documento_1_general.md`.

Estructura: Portada · 1. Descripción de la aplicación · 2. Documentos y versiones · 3. Arquitectura del arquitecto · 4. Cuentas · 5. Flujo de tráfico · 6. Cadenas de acceso · 7. Pendientes.

- Portada: proyecto, aplicación, tracking code, versión del documento (AAAAMMDD-vNN), líder técnico del equipo de la aplicación (nombre y contacto) y responsable de infraestructura (nombre y contacto). Una nota: documento de entrada que resume el estado y referencia los documentos de detalle.
- 1. Descripción de la aplicación: qué hace y qué equipo la usa, en una o dos líneas. Sin enlaces (van en la sección 2).
- 2. Documentos y versiones (une el 1 con el 2 y el 3):
  - Tabla Documento | Qué contiene | Versión vigente, con enlace a cada documento: repositorio de la aplicación (versión = tag) y compartidos y manuales (versión AAAAMMDD-vNN). Sin copia de la tabla de versiones compartidas; esa tabla vive solo en el documento 3. Los RC en proceso de los repositorios compartidos se indican en la tabla de versiones del documento 3.
  - Subsección "Tag desplegado del repositorio de la aplicación": tabla Repositorio | DEV | PRE | PRO, sin enlaces.
  - Un tag que aún no llegó a PRE se marca "(en pruebas)", por ejemplo `0.2.4 (en pruebas)`, y **solo en ese caso** se agrega una nota debajo: "0.2.4 (en pruebas): aún no llegó a PRE; se documentará en el repositorio de la aplicación cuando se entregue." Si no hay tags en pruebas, no va ninguna nota.
- 3. Arquitectura del arquitecto: solo la versión vigente, con su número y la fecha en que llegó, el diagrama pegado (incrustado) y un enlace de SharePoint a la carpeta de esa versión en `01_Arquitectura/` (Excel, otros archivos y correo de aprobación).
- 4. Cuentas: matriz de cuentas (filas EKS, Workload, Data; columnas DEV, PRE, PRO; celda "alias · número"). Si la aplicación no usa una cuenta, la fila lleva "No usa" en cada ambiente. Los dominios base no van en el documento 1 (no son propios de la aplicación); lo que importa es el FQDN, que va en la sección 5.
- 5. Flujo de tráfico: diagrama propio (draw.io), separado del de cadenas de acceso. Entrada: WAF corporativo → WAF de AWS → dominio → API Gateway (+ Cognito y authorizer) → VPC Link → NLB → NGINX → ingress → space. Salida: proxy corporativo para APIs externas (no todos los microservicios lo usan), VPC endpoint tipo Gateway para S3 y DynamoDB, resolución Route 53 hacia VPC endpoints centralizados para otros servicios. Línea continua para lo que gestiono, punteada para lo corporativo (WAF, proxy, VPC endpoints, Route 53), con leyenda. Un solo diagrama lógico, sin nombres de un ambiente; DEV solo cambia en API privada, dominio interno y sin WAF, y eso va como nota en el diagrama. Debajo, solo una tabla con el FQDN de la API por ambiente (tipo interno/público y FQDN). Los nombres de API Gateway, VPC Link, NLB y demás piezas viven solo en el documento 3.
- 6. Cadenas de acceso: **solo un diagrama** (draw.io), separado del de tráfico, sin tabla. Una línea de introducción: qué rol asume cada rol IRSA en otras cuentas y a qué recursos llega; la service account de cada rol IRSA está en el documento 3. Contenido: cajas por cuenta (EKS, Workload, Data si aplica); en EKS los roles IRSA con el space que los usa; en la otra cuenta los roles destino y sus recursos. Flechas con etiquetas fijas: asume, lectura, escritura, lectura/escritura, descifrar, invocar. Una flecha por recurso al que llega cada rol (incluye permisos propios del rol IRSA, como KMS). Recursos del mismo tipo y mismo acceso agrupados en una caja ("DynamoDB: gene001, gene002"). No van acciones IAM individuales, condiciones ni relaciones de confianza (están en el código). Nombres con marcadores `{amb}`/`{env}` cuando siguen un patrón. Si un nombre es irregular entre ambientes, en la caja va un nombre lógico y, dentro del mismo diagrama, una leyenda (tabla Nombre lógico | DEV | PRE | PRO) con el nombre real en cada ambiente; la leyenda incluye también qué significan `{amb}` y `{env}`. Los roles sin uso no se dibujan: siguen en el documento 3 con estado "Sin uso". Se actualiza solo cuando aparece acceso a un nuevo tipo de recurso o a otra cuenta.
- 7. Pendientes: **no se mantiene una lista**. La sección es una guía fija de dónde se ven los pendientes en las propias tablas: tags por promover ("(en pruebas)" en la sección 2), recursos por homologar (celdas "Pendiente" con nota en el documento 3), recursos por eliminar ("Sin uso" en el documento 3), accesos solicitados ("Sin acceso" en la sección 2 del documento 3). Las tareas para resolverlos se llevan en Focus Flow o Jira, no en la documentación.

### Documento 2: Repositorio de la aplicación
Responde: ¿qué crea mi repositorio y qué trajo cada versión? Es el espejo del repositorio.

- Portada: "Versión: <tag>". Cada versión del documento corresponde a un tag. Solo se edita cuando sale un tag nuevo.
- Punto de partida: la primera versión del documento 2 es **0.2.3**, la única entrega desplegada hoy en los tres ambientes. **El historial empieza en 0.2.3**: esa primera entrada se titula "Punto de partida", indica los tags anteriores incluidos (0.0.1 a 0.2.2) y lista todos los recursos existentes, sin detallar entregas anteriores. En el inventario, todos los recursos existentes figuran como creados en 0.2.3. Desde la siguiente entrega, cada entrada lleva las tablas de creados, modificados y eliminados.
- Estructura: Portada · 1. Descripción del repositorio · 2. Arquitectura del repositorio · 3. Inventario actual · 4. Diferencias por ambiente · 5. Historial de entregas. Ver `ejemplo_documento_2_repositorio.md`.
- Descripción: nombre del repositorio y la única cuenta donde despliega (alias y número por ambiente).
- Arquitectura del repositorio: indica en qué versión de la arquitectura del arquitecto se basa (el diagrama del arquitecto vive solo en el documento 1) e incluye mi diagrama propio de lo que despliega este repositorio. Fuente en `03_Diagramas/` del directorio de trabajo; la imagen se pega en el documento y queda incrustada.
- Diferencias por ambiente: enlaces a los `.tfvars` de cada ambiente y una tabla con una fila por recurso, solo con el dimensionamiento relevante (tipo de instancia, réplicas, capacidad, Multi-AZ). No se documentan subnets, security groups, IDs ni ARNs. Los recursos que existen solo en algunos ambientes se indican en la columna Ambientes del inventario.
- No muestra qué tag está desplegado en cada ambiente ni fechas de promoción: eso vive solo en el documento 1.
- Inventario actual: lo que existe hoy, agrupado por tipo (base de datos, almacenamiento, integración, roles…), con en qué tag se creó y su último cambio.
- **Solo se documentan los tags de entrega**: un tag es de entrega cuando llega a PRE. Los tags de trabajo (solo DEV, luego reemplazados) no generan versión del documento; quedan listados dentro de la entrega que los incluye.
- Inventario agrupado por categoría de AWS (título) y tipo de recurso (subtítulo), sin columna de tipo. Columnas: Recurso (con `{env}` en la parte del nombre que cambia por ambiente), Propósito, Ambientes, Creado en, Último cambio. "Creado en" y "Último cambio" siempre son tags de entrega. Al inicio, una tabla de resumen con grupo, tipo y cantidad.
- Historial por tag de entrega, del más reciente al más antiguo. Cada entrada: título "<tag> · <fecha> · [Ver tag]" con enlace al tag en el repositorio, resumen, arquitectura de referencia, tags de trabajo incluidos, y tres tablas (creados, modificados, eliminados) con columnas Recurso, Tipo, Detalle, Ticket. Si una no tiene nada: "Ninguno".
- No hay sección aparte de recursos eliminados: cada eliminación queda en la entrega donde ocurrió.

### Documento 3: Compartidos y manuales
Responde: ¿qué hice para esta aplicación fuera de su repositorio, en cada ambiente?

- Ver `ejemplo_documento_3_compartidos.md`.
- Portada: "Versión del documento: AAAAMMDD-vNN". Sin tabla de control.
- Estructura: 1. Introducción (incluye el punto de partida 20261122-v01) · 2. Versiones de los repositorios compartidos · 3. Cuenta EKS · 4. Clúster EKS (Flux) · 5. Cuenta Workload (compartido) · 6. Cuenta Data (compartido) · 7. Operaciones manuales · Anexo A. Network policies.
- **Las secciones de cuenta Workload y cuenta Data son opcionales según la aplicación:** puede existir una, la otra, ambas o ninguna. Una sección existe si la aplicación tiene (o debe tener) algo en ese repositorio compartido. Si no existe, tampoco aparece su alias en la leyenda ni su fila en la tabla de versiones, y la numeración se recalcula (los enlaces internos apuntan al identificador de la sección, no a su número). En el documento 1, la cuenta que no se usa sigue apareciendo en la matriz de cuentas con "No usa". Ejemplo: nexhub no usa Data, así que su documento 3 no tiene esa sección y Operaciones manuales pasa a ser la 6.
- Alias de repositorios compartidos (cpe = Santander Consumer Perú): cpeeks-repository (Terraform cuenta EKS), cpeflux-repository (Flux del clúster), cpewkl-repository (Terraform cuenta Workload), cpedat-repository (Terraform cuenta Data), sysops-manuales (operaciones manuales). La introducción lleva una leyenda con alias y qué es (sin nombres completos). Los títulos de sección usan el alias. Al inicio de cada sección de cuenta, una tabla de 3 filas: ambiente, nombre completo del repositorio (con enlace al repositorio) y número de cuenta.
- Versiones de los repositorios compartidos: tabla con una fila por alias (cada alias es un enlace interno a su sección del documento, por el identificador estable de la sección); columnas DEV, PRE, PRO. Cada celda: último tag o commit que modificó algo de la aplicación, enlazado al tag o commit, con su fecha (operaciones manuales: solo fecha). Un tag no estable o un RC en proceso se marcan en la misma celda, por ejemplo `0.18.2 (no estable) · en proceso 0.18.3-rc.16`. Esta tabla pertenece al documento 3 porque solo cambia cuando cambia el documento 3.
- Los nombres de los repositorios compartidos y sus cuentas viven solo aquí, al inicio de cada sección. El documento 1 tiene la matriz de cuentas (alias y número) y el repositorio de la aplicación; los dominios base solo están en el documento 3, junto al certificado.
- Organizado **por cuenta, no por ambiente**, para comparar de un vistazo. Dentro de cada cuenta: grupo de AWS (título) y tipo de recurso (subtítulo), igual que el documento 2.
- Tablas comparativas: una fila por recurso (`{env}` en el nombre), columnas Recurso, Propósito, DEV, PRE, PRO, Nota. Las celdas solo llevan el estado; el tag es del repositorio completo y está en la sección 2. El ticket va en la nota solo si aporta.
- Excepción: recursos distintos por ambiente (API Gateway, ingress) van con una fila por ambiente y sus columnas propias. API Gateway: archivo OpenAPI vigente como texto (por ejemplo `openapi_v14.yaml`, que vive versionado en cpeeks-repository) y último cambio con fecha y ticket.
- Roles IAM en la cuenta EKS, en dos subtítulos: "Rol IAM (IRSA)" (los que asumen los pods) y "Rol IAM de servicio" (los que declaro explícitamente para servicios AWS, como el de la Lambda authorizer). No llevan columna de qué rol asumen ni relación de confianza: la cadena completa está en el documento 1. Los roles que crea un módulo por dentro o que existen a nivel de repositorio sin ser de la aplicación (por ejemplo, el rol de CloudWatch de API Gateway) no se documentan.
- Flux se documenta de forma legible para otra persona, no como copia del repositorio: una fila por cosa creada, con su propósito en palabras simples. Al inicio de la sección, una tabla "Archivos de nexhub en el repositorio" (Contenido | Archivo), **sin enlaces**, con la ruta base `infrastructure/{amb}/us-east-1/cgs-infrapl-ekscpe{amb}config/`: namespaces/cpe-nexhub.yaml, service-accounts/sa-cpe-nexhub-{amb}.yaml, secrets/externalsecrets-nexhub.yaml, nginx/nginx-nexhub.yaml, nginx/ingress-nexhub.yaml, network-policy/cpe-nexhub-{space}-{amb}.yaml, kubedb/kubedb-nexhub.yaml. No lleva enlaces porque tendrían que apuntar al commit y se actualizarían en cada cambio; para ver un archivo en la versión documentada se abre el commit de la tabla de versiones (sección 2) y se navega a la ruta. Cada subsección indica en una línea de texto de qué archivo sale ("Archivo: `secrets/externalsecrets-nexhub.yaml`").
- Ingress: una sola subsección para todos los spaces, porque un mismo archivo los define. Una fila por ambiente: Ambiente | Ingress (los de cada space, separados por ·) | Último cambio (fecha y ticket). Sin columna de archivo: el ingress se sobrescribe en el repositorio Flux y se ve en el commit de la sección 2. Sin columna de API Gateway: con un solo API Gateway por ambiente, la relación ya está en el diagrama de flujo de tráfico del documento 1. Si una aplicación tiene más de un API Gateway por ambiente, se agrega la columna "API Gateway" para indicar cuál expone cada ingress.
- Además de lo anterior, Flux incluye: el controlador NGINX de la aplicación (una fila: crea el NLB interno y la IngressClass; lo que el chart crea por dentro no se lista) y el acceso al dashboard de Kubernetes (una fila: service account cuyos permisos cambian por ambiente; las celdas de ambiente dicen el nivel de acceso, por ejemplo Lectura o Solo observabilidad; su token se trata como credencial en Operaciones manuales).
- **Por regularizar:** lo que no pertenece a la aplicación, o que habría que corregir, se indica en la nota de la fila empezando con "Por regularizar:" (por ejemplo, un puerto que apunta a otro proyecto o un permiso más amplio de lo necesario). No se abre una sección aparte.
- En el documento de una aplicación solo va lo de esa aplicación. Si algo toca a otro proyecto, se menciona en una nota.
- En Flux se documenta lo que tiene identidad o relaciones que alguien necesita entender (service accounts, ExternalSecrets, ingress, NLB, network policies). Las piezas fijas que son siempre iguales en cada space (como el SecretStore) se mencionan en una línea, sin tabla.
- Secrets Manager (cuenta EKS): tabla Recurso | Propósito | DEV | PRE | PRO | Nota, sin columna de quién lo usa (eso se ve en el ExternalSecret de cada space). Nunca se documentan las propiedades internas de un secreto ni sus valores.
- No hay diagramas en el documento 3: solo tablas.
- Estado "Pendiente" cuando algo debería existir y falta crearlo u homologarlo; "No existe" solo cuando no existe y no se espera que exista.
- Regla de nombres: si el nombre cambia entre ambientes solo en la parte del ambiente, se usa `{env}` o `{amb}` (ver Convención de nombres); si cambia de otra forma (usuarios de BD, dominios), la fila usa un nombre lógico y cada celda lleva el nombre real y su estado (por ejemplo, "usr_nexhub_app · Creado").
- Certificados y dominios personalizados: el FQDN cambia por ambiente; la fila usa un nombre lógico ("Dominio de la API") y cada celda indica tipo (Interno/Público) y FQDN. Encima de la tabla, una tabla de dominios base por ambiente (interno y público).
- VPC Link: se crea a mano en la cuenta EKS; va en la sección de la cuenta EKS, grupo Redes, con "Creado a mano". NLB: lo crea NGINX desde Flux; va en el space `cpe-nexhub-ingres-{amb}` como Service de tipo LoadBalancer.
- Recursos AWS creados a mano (dominios personalizados, secretos en Secrets Manager, VPC Link) van en su cuenta y grupo, con "Creado a mano" en la nota.
- Flux: primero una tabla de spaces de la aplicación (existencia por ambiente); luego una subsección por space y, dentro, por tipo: service accounts (con su rol IRSA; incluye la de External Secrets de cada space), External Secrets (un solo ExternalSecret por space que agrupa varios secretos de Secrets Manager: una fila con la lista de secretos que lee; el SecretStore `external-secrets-store` no lleva tabla, se menciona en una línea porque es fijo y siempre igual), ingress (una sola subsección para todos los spaces; ver más abajo) y network policies (una fila por space: en cada ambiente, reglas aplicadas, por ejemplo "6 de 7 aplicadas", con enlace interno a su parte del anexo A y enlace al YAML de ese ambiente en el repositorio Flux). Solo lo que gestiona infraestructura; ConfigMaps y despliegues los gestiona el equipo de desarrollo y no se documentan. nexhub tiene 3 spaces: `cpe-nexhub-ingres-{amb}` (NGINX), `cpe-nexhub-neg-{amb}` y `cpe-nexhub-tec-{amb}` (aplicación).
- **Anexo A. Network policies** (al final del documento 3). Las network policies son una plantilla igual en todos los ambientes; solo cambian algunos valores. Se separan la regla y el valor:
  - **Grupos de valores:** una tabla de grupos que cambian por ambiente (Grupo | DEV | PRE | PRO), por ejemplo "Red GS (nodos, API server, LB)" y "Recursos del proyecto", y una tabla de grupos iguales en todos los ambientes (Grupo | CIDR), por ejemplo API server (clusterIP), Proxy corporativo, VPC endpoints, Prefix list DynamoDB, Prefix list S3, Servidor Contáctanos, IMDS. Cada CIDR se escribe una sola vez.
  - **Reglas base:** las policies idénticas en todos los spaces de aplicación (por ejemplo `allow-ingress-from-nginx`, `default-allow-operators`, `allow-egress-to-project-resources`, `allow-egress-to-consumer-server`) se escriben una sola vez.
  - **Reglas por space:** solo las propias de cada space (por ejemplo DynamoDB en neg, DynamoDB y S3 en tec, reglas entre microservicios, reglas del space de NGINX).
  - Tablas de reglas: Policy | Dirección (Ingress/Egress) | Origen o destino (nombre del grupo, namespace o pod) | Puerto (con protocolo) | DEV | PRE | PRO. Una fila por regla dentro de cada policy. Estados: Aplicada, Pendiente, No aplica.
  - El detalle exacto (selectores, YAML completo) queda en el repositorio Flux; cada space enlaza su YAML por ambiente.
- No hay sección de diferencias entre ambientes: se ven en cada tabla (estados y notas), que es también donde se leen los pendientes.
- Operaciones manuales: además de los usuarios de base de datos, una tabla "Otras credenciales que administro" (por ejemplo el token del dashboard: credencial, uso, dónde está —entrada de KeePass—, estado por ambiente). La tabla de entregas de credenciales cubre cualquier credencial (columna Credencial, con su tipo entre paréntesis).
- Operaciones manuales incluye una tabla **"Scripts y cargas manuales"**, que es un **registro** (acumula filas): una fila por ticket aplicado, de la más reciente a la más antigua. Columnas: Fecha | Ambiente | Ticket | Qué se hizo | Destino (RDS, tabla DynamoDB o bucket S3, con su nombre). Anchos sugeridos: 20, 14, 30, 60, 26 mm.
  - No se agrupa por esquema ni por operación: un script puede tocar varios esquemas y cada ambiente puede recibir scripts distintos. Lo que une todo es el ticket.
  - El detalle vive en `04_OperacionesManuales/<ticket>/`, con los archivos **numerados en el orden de ejecución** (`01_…`, `02_…`). Mis comandos previos (por ejemplo, eliminar una tabla) van en un archivo propio dentro de la misma carpeta, con `previo` en el nombre: `01_20261119_previo_eliminar_tabla_reportes.sql`.
  - Operaciones sin ticket: identificador `JNTK` + fecha + correlativo del día (`JNTK20261120-01`), usado como nombre de su carpeta y en la columna Ticket.
  - Si un ticket reemplaza lo aplicado en otro, se indica en "Qué se hizo" ("Reemplaza lo cargado en RITM…"); la fila anterior se mantiene porque también se ejecutó.
  - Lo pendiente en otro ambiente se sigue en Focus Flow, no en esta tabla.
  - Encima de la tabla, un solo enlace de SharePoint a `04_OperacionesManuales/`. El directorio de trabajo solo es accesible para el personal de infraestructura, así que todos los archivos de carga se guardan ahí.
- Criterio general: las tablas que describen **cómo está algo hoy** muestran solo lo vigente y se sobrescriben (recursos, usuarios, credenciales); las que describen **algo que se hizo** son registros que acumulan filas (scripts y cargas, entregas de credenciales, secretos recibidos).
- Operaciones manuales: además de los usuarios de base de datos, una tabla "Otras credenciales que administro" (por ejemplo el token del dashboard: credencial, uso, dónde está —entrada de KeePass—, estado por ambiente). La tabla de entregas de credenciales cubre cualquier credencial (columna Credencial, con su tipo entre paréntesis).
- Operaciones manuales incluye una tabla **"Scripts y cargas manuales"** para todo lo que el equipo envía por ticket y se aplica a mano: Operación (nombre lógico) | Tipo (Script de esquema, Script de datos, Carga de datos iniciales, Carga de archivos) | Destino (RDS, tabla DynamoDB o bucket S3, con su nombre) | DEV | PRE | PRO. Cada celda de ambiente lleva el nombre del archivo vigente en la primera línea y "fecha · ticket" en la segunda, porque el archivo, la fecha y el ticket pueden ser distintos por ambiente. Solo la versión vigente; las anteriores quedan en la carpeta, sin mencionarse. Los archivos viven en `04_OperacionesManuales/<ticket>/` (o `AAAAMMDD_sin_ticket_descripcion/`); encima de la tabla, un solo enlace de SharePoint a esa carpeta. Si antes de ejecutar lo que envía el equipo hay que correr comandos propios (por ejemplo, eliminar una tabla), se guardan en un archivo propio en la misma carpeta del ticket, con `previo` en el nombre (`20261119_previo_eliminar_tabla_reportes.sql`), y la celda lista los archivos ejecutados en orden ("1. … 2. …"). Si una nueva versión reemplaza a una anterior que llegó en otro ticket, solo cambia la celda: el documento muestra lo que se ejecutó y está vigente; las versiones anteriores quedan en su carpeta de ticket. El directorio de trabajo solo es accesible para el personal de infraestructura, así que todos los archivos de carga se guardan ahí.
- Operaciones manuales: usuarios de base de datos, una fila por usuario lógico (uso, permisos, dónde está la credencial: secreto en AWS o entrada de KeePass, estado por ambiente), entregas de credenciales y registro de secretos recibidos (secreto, ambiente, acción creado/valor actualizado, solicitado por, fecha, ticket). Estas dos últimas tablas acumulan filas.
- Nunca se guardan valores de secretos. KeePass solo para credenciales que yo creo o administro; los secretos que envía el equipo viven solo en Secrets Manager.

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

## 5. Reglas generales

- Solo la versión vigente; nunca se mencionan versiones anteriores ni iteraciones descartadas.
- Si la misma versión viaja entre ambientes: una fila con columnas DEV/PRE/PRO. Si cada ambiente tiene su propio recurso y numeración (API Gateway, scripts de datos, todo lo de los compartidos): una fila por ambiente.
- Valores de estado: En uso, Creado, Sin uso, No existe, No aplica, No usa, Pendiente, Sin acceso, (no estable). "Pendiente" = debería existir y falta crearlo u homologarlo; "No existe" = no existe y no se espera que exista.
- Cada recurso indica su origen: repo propio, EKS, Flux, Workload compartido, Data compartido o manual.
- Nunca secretos, contraseñas, cadenas de conexión ni endpoints privados. Los números de cuenta sí se incluyen.
- Texto en español bien escrito, con tildes y ñ.

## 6. Convención de nombres

Los documentos siempre usan el **nombre real** de cada recurso, tal como existe, aunque no siga la convención (por ejemplo, un código de región mal puesto al crearlo se documenta igual, con una nota).

### V-003 (recursos AWS en general)

`[entidad 3][entorno 2][región 3][tipo 3][aplicación 6][funcionalidad 4][secuencia 3]` = 24 caracteres.

| Segmento | nexhub |
|---|---|
| Entidad | `cpe` (Santander Consumer Perú) |
| Entorno | `d3` (DEV), `i3` (PRE), `p3` (PRO) |
| Región | `ae1` (AWS us-east-1) |
| Tipo | Según el Naming Convention Excel Simulator. Conocidos: `lam` Lambda, `kms` KMS, `as3` S3 |
| Aplicación | `nexhub` |
| Funcionalidad | En nexhub todos los recursos usan `gene`; solo el bucket S3 de logs usa `logg`. Los recursos del mismo tipo se distinguen por la secuencia (`gene001`, `gene002`) y su propósito se explica en la columna Propósito. Se asume que la secuencia es **global en la aplicación** (no por cuenta), pendiente de confirmar |
| Secuencia | `001`, `002`… |

Ejemplos reales: `cped3ae1lamnexhubgene001`, `cped3ae1kmsnexhubgene001`, `cped3ae1as3nexhubgene001`, `cped3ae1as3nexhublogg001` (bucket de logs que crea el módulo).

### CV-004 (recursos asociados)

`[nombre del padre 24]-[tipo 3][secuencia 2]`. Ejemplo: `cped3ae1as3nexhubgene001-kms01` (KMS del S3). Si lo crea un módulo, se menciona en el propósito del padre; si se declara explícitamente, lleva fila propia.

### Recursos que no siguen V-003

| Recurso | Convención en la práctica |
|---|---|
| Roles y políticas IAM | Variada: a veces termina en `-role`, `_role`, `-policy`, `_policy`, o en nada; puede cambiar entre ambientes |
| API Gateway | Variada; la define el proyecto y puede cambiar entre ambientes |
| Secretos (Secrets Manager) | `/[ambiente]/[tracking code]/[proveedor]`, por ejemplo `/dev/nexhub/postgresql`, `/dev/nexhub/celmedia` |
| Namespaces (spaces) | `cpe-nexhub-[space]-[ambiente]`: `cpe-nexhub-ingres-pre`, `cpe-nexhub-neg-pre`, `cpe-nexhub-tec-pre` |
| Service accounts de aplicación | Se busca homologarlas con su rol IRSA: `nexhub-neg-dynamodb-pre-sa` → `nexhub-neg-dynamodb-pre-role`. No siempre coincide: `nexhub-tec-s3-pre-sa` → `nexhub-tec-services-pre-role` |
| Service accounts de External Secrets | Nombre heredado: `pre-cpe-cpe-nexhub-neg-pre` → rol `external-secrets-nexhub`. A futuro: `cpei3-cpe-pltint-risk-pre` → `external-secrets-pltint` |
| External Secrets | `[ambiente]-[descripción]-[tracking code]`, por ejemplo `pre-publickey-nexhub` (nombre heredado y ambiguo: agrupa todos los secretos del space; sugerido al renombrar: `pre-secrets-nexhub`) |
| Ingress | `cpe-nexhub-[space]-[ambiente]-ingress`, por ejemplo `cpe-nexhub-neg-pre-ingress` |
| Network policies | Descriptivas, sin ambiente: `ingress-allow-ingress-to-nginx`, `allow-ingress-from-nginx`, `default-allow-operators`, `allow-egress-to-project-resources`, `allow-egress-to-consumer-server`, `egress-allow-443-to-cidrs-dynamo`, `default-allow-[otro servicio]` (por ejemplo `default-allow-cpe-nxhbsc-bewatchscreening`) |

### Marcadores en los documentos

- `{env}` = `d3`, `i3`, `p3` (segmento de entorno de V-003). Ejemplo: `cpe{env}ae1as3nexhubgene001`.
- `{amb}` = `dev`, `pre`, `pro` (ambiente escrito en palabras, en secretos, namespaces, service accounts, ingress y roles). Ejemplo: `/{amb}/nexhub/postgresql`.
- Si el nombre no cambia solo en esa parte (roles, API Gateway con nombres irregulares), la fila usa un nombre lógico y cada celda lleva el nombre real.
- La introducción de los documentos 2 y 3 lleva una leyenda con estos dos marcadores.

## 7. Versiones de los documentos

- Documento 2: versión = tag de entrega (por ejemplo, 0.2.3).
- Documentos 1 y 3: versión con formato **AAAAMMDD-vNN** (año, mes, día y correlativo del día), por ejemplo 20261122-v01, 20261122-v02.
- **Cada documento solo cambia de versión cuando cambia su contenido.** No se generan versiones vacías.
- El documento 3 cambia cuando hay un cambio en repositorios compartidos u operaciones manuales; su tabla de versiones compartidas dice en qué tag o commit estaba cada repositorio en esa versión.
- El documento 1 cambia siempre que cambia cualquier cosa (incluye promociones del repositorio de la aplicación) y referencia "Documento 2, versión <tag>" y "Documento 3, versión AAAAMMDD-vNN".
- Si la versión del documento 1 es más reciente que la del documento 3 que referencia, significa que lo compartido no cambió desde entonces.
- Cada versión se guarda como un archivo HTML en `versiones/` y no se modifica nunca (ver la sección 4).

## 8. Flujo de actualización

1. Primero el documento del detalle:
   - Cambio en repositorio compartido u operación manual: documento 3 (recurso, celda de su tabla de versiones y nueva versión AAAAMMDD-vNN).
   - Nuevo tag de entrega: documento 2 (inventario, historial y versión = tag).
2. Al final el documento 1: lo que corresponda (tag por ambiente del repositorio de la aplicación, referencia "Documento 2, versión <tag>" o "Documento 3, versión AAAAMMDD-vNN", exposición, cadenas) y su propia nueva versión AAAAMMDD-vNN.
3. Una promoción de un tag ya entregado (por ejemplo, a PRO) solo cambia el documento 1.

Para ver el pasado: abrir el HTML guardado del documento 1 de esa fecha; ahí dice qué versión del documento 2 (tag) y del documento 3 (AAAAMMDD-vNN) abrir, y esos HTML están en `versiones/`. Comparar dos versiones de un mismo documento (filas agregadas, quitadas y celdas cambiadas) queda para una fase posterior de Folium.

## 9. Datos actuales de nexhub (versión 20261122-v01)

**Repositorio de la aplicación:** `cgs-infrapl-cpe-nexhub-resources-wl`, despliega en Workload.
Tag desplegado en DEV, PRE y PRO: **0.2.3**.

Tags de entrega históricos: 0.1.0, 0.2.0 y 0.2.3. El documento 2 empieza en **0.2.3** como punto de partida; las entregas anteriores no se detallan.

**Repositorios compartidos:**

| Ambiente | Repositorio | Nombre | Estado |
|---|---|---|---|
| DEV | Flux | cgs-infrapl-ekscpedevconfig | Sin tags |
| DEV | EKS | cgs-infrapl-cpe-cpeeks-dev-resources-th | 0.33.0 |
| DEV | Workload | cgs-infrapl-cpe-cpedev-resources-th | Sin acceso, solicitado |
| DEV | Data | cgs-infrapl-cpe-cpedat-dev-resources-th | Sin acceso, solicitado |
| PRE | Flux | cgs-infrapl-ekscpepreconfig | Sin tags |
| PRE | EKS | cgs-infrapl-cpe-cpeeks-pre-resources-th | 0.30.0; en proceso 0.31.0-rc.5 |
| PRE | Workload | cgs-infrapl-cpe-cpepre-resources-th | Sin acceso, solicitado |
| PRE | Data | cgs-infrapl-cpe-cpedat-pre-resources-th | Sin acceso, solicitado |
| PRO | Flux | cgs-infrapl-ekscpeproconfig | Sin tags |
| PRO | EKS | cgs-infrapl-cpe-cpeeks-pro-resources-th | 0.18.2 (no estable); en proceso 0.18.3-rc.16 |
| PRO | Workload | cgs-infrapl-cpe-cpepro-resources-th | Sin acceso, solicitado |
| PRO | Data | cgs-infrapl-cpe-cpedat-pro-resources-th | Sin acceso, solicitado |

**Clúster EKS de PRE:** `cpei3airekscpeeksgene001`. Lleva el código de región `air` (Irlanda), pero está desplegado en us-east-1 (North Virginia): es el caso de código de región incorrecto, que se documenta con su nombre real y una nota.

**Secretos de nexhub en Secrets Manager (cuenta EKS):** `/{amb}/nexhub/` + postgresql, gesintel, celmedia, sky, facephi, contactanos, modelica, qurable, lambda. El space neg lee gesintel y postgresql; el space tec lee postgresql, celmedia, sky, facephi, contactanos, modelica, qurable y lambda. Ambos spaces usan el mismo rol `external-secrets-nexhub`.

**Dominios base:**

| Tipo | DEV | PRE | PRO |
|---|---|---|---|
| Interno | *.sva.cloud.scf.dev.corp | *.sva.cloud.scf.pre.corp | *.sva.cloud.scf.corp |
| Público | No aplica (solo existe en PRE y PRO) | *.santanderconsumer.com.pe | *.santanderconsumer.com.pe |

El dominio interno es el mismo para todos los proyectos y el ambiente se distingue por subdominio; el público es el mismo para todos.

**Dominios de la API de nexhub:**

| DEV | PRE | PRO |
|---|---|---|
| apis-nexhub.sva.cloud.scf.dev.corp | api-uat.santanderconsumer.com.pe | api-apptarjetas.santanderconsumer.com.pe |

**Cuentas** (referencia completa para todos los proyectos; en el documento 1 de nexhub la fila Data va como "No usa" porque nexhub no tiene recursos en Data):

| Ambiente | Cuenta | Alias | Número |
|---|---|---|---|
| DEV | EKS | scf01-dev-glob-acc-cpe-cpeeks | 885268411452 |
| DEV | Workload | scf01-dev-glob-acc-cpe-cpedev | 511194960745 |
| DEV | Data | scf01-dev-glob-acc-cpe-cpedat | 210884642741 |
| PRE | EKS | scf01-pre-glob-acc-cpe-cpeeks | 458284369113 |
| PRE | Workload | scf01-pre-glob-acc-cpe-cpepre | 266676570863 |
| PRE | Data | scf01-pre-glob-acc-cpe-cpedat | 198449005597 |
| PRO | EKS | scf01-pro-glob-acc-cpe-cpeeks | 203171087866 |
| PRO | Workload | scf01-pro-glob-acc-cpe-cpepro | 348281600354 |
| PRO | Data | scf01-pro-glob-acc-cpe-cpedat | 371034784480 |

## 10. Cómo usar este archivo y los ejemplos

- Este archivo define el **contenido**: estructura de cada documento, secciones, reglas, convención de nombres, versiones y flujo de actualización.
- Los tres ejemplos (`ejemplo_documento_1_general.md`, `ejemplo_documento_2_repositorio.md`, `ejemplo_documento_3_compartidos.md`) son moldes: la estructura y las reglas valen; los datos marcados como de muestra no.
- El aspecto final de los documentos está en el HTML aprobado (`plantilla_documento_3_compartidos.html`).
- Este archivo y los ejemplos contienen datos reales del banco: no se suben a repositorios (la carpeta `referencia/` va en `.gitignore`). Ningún dato real va en el código, las pruebas ni los commits de Folium; las pruebas usan datos inventados dentro del propio código.
