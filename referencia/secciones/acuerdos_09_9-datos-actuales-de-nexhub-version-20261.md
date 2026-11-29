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

