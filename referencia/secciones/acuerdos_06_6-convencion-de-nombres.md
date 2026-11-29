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

