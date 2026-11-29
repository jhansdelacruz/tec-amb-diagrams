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

