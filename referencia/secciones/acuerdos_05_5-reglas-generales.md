## 5. Reglas generales

- Solo la versión vigente; nunca se mencionan versiones anteriores ni iteraciones descartadas.
- Si la misma versión viaja entre ambientes: una fila con columnas DEV/PRE/PRO. Si cada ambiente tiene su propio recurso y numeración (API Gateway, scripts de datos, todo lo de los compartidos): una fila por ambiente.
- Valores de estado: En uso, Creado, Sin uso, No existe, No aplica, No usa, Pendiente, Sin acceso, (no estable). "Pendiente" = debería existir y falta crearlo u homologarlo; "No existe" = no existe y no se espera que exista.
- Cada recurso indica su origen: repo propio, EKS, Flux, Workload compartido, Data compartido o manual.
- Nunca secretos, contraseñas, cadenas de conexión ni endpoints privados. Los números de cuenta sí se incluyen.
- Texto en español bien escrito, con tildes y ñ.

