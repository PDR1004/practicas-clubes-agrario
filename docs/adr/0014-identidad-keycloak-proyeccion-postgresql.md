# ADR-0014: Identidad en Keycloak y proyección local en PostgreSQL

- **Estado**: Aceptada
- **Fecha**: 2026-12-20

## Contexto

El modelo tiene dos sistemas que almacenan datos de usuario: Keycloak (realm `clubes`, con su propia base
`keycloak_db`; ver ADR-0012) y `clubes_db`, donde la tabla `usuario` guarda `username`, `email`, `nombre` y
`apellido` junto con datos propios del dominio. El backend ya modela la autorización con roles de Keycloak y
alcance institucional en PostgreSQL (ADR-0005), y `keycloak_sub` es el identificador estable con el que se
vincula una cuenta del realm con su fila local.

La semilla de desarrollo mostraba una inconsistencia: resolvía el `sub` en Keycloak pero construía `username`,
`email`, `nombre` y `apellido` con valores propios (`username@clubes.local`), en lugar de tomar la identidad
real del realm. En particular, `admin` y `admin-club` tenían emails y nombres distintos en ambos sistemas. Esa
divergencia vuelve ambiguo qué dato es autoridad y puede filtrarse a listados, perfiles o soporte.

## Decisión

1. **Keycloak es la fuente de verdad de identidad y autenticación.** El `sub`, `username`, `email`,
   `firstName`/`lastName`, las credenciales, contraseñas, MFA y las sesiones pertenecen exclusivamente a
   Keycloak. La aplicación no accede a `keycloak_db`: cuando necesita escribir o resolver identidad usa la
   Admin API.
2. **PostgreSQL conserva una proyección local de lectura** en `usuario` con `username`, `email`, `nombre` y
   `apellido`. No es una segunda autoridad de identidad ni se usa para autenticar; existe para que las
   consultas habituales de perfil, listados, búsquedas y `/auth/me` se resuelvan en PostgreSQL sin consultar
   Keycloak en cada operación.
3. **`keycloak_sub` es el único vínculo entre ambos sistemas.** No se usa `username` ni `email` como nexo,
   porque pueden cambiar y no son identificadores estables.
4. **Los datos institucionales, relaciones con clubes y categorías, estado de negocio e historial pertenecen a
   PostgreSQL:** `id_liga`/`id_club` (alcance, RN-15), `telefono`, `dni`, `activo`, `usuario_rol` y
   `usuario_categoria`. Los roles globales y su autorización siguen en Keycloak según ADR-0005.
5. **La sincronización de la proyección es explícita y acotada.** Al crear o editar usuarios, el backend
   proyecta los datos de identidad desde Keycloak. La semilla de desarrollo busca la representación completa
   de cada usuario semilla en Keycloak por `username`, usa su `id` como `keycloak_sub` y persiste
   `username`, `email`, `nombre` y `apellido`. Si la fila local ya existe por `keycloak_sub`, solo actualiza
   esos cuatro campos de identidad: no cambia `id_usuario` ni `keycloak_sub` y no sobrescribe teléfono, DNI,
   alcance institucional, estado de negocio, categorías ni historial de roles.
6. **No se implementa reconciliación automática ni Outbox/Saga en este cambio.** Las divergencias entre
   sistemas se detectan y corrigen en tareas posteriores con un mecanismo explícito.

## Alternativas consideradas

- **Eliminar `username`, `email`, `nombre` y `apellido` de PostgreSQL y consultar Keycloak siempre:** descartada.
  Agrega una llamada al IdP en cada listado o perfil, incrementa latencia y acopla la disponibilidad de las
  lecturas a Keycloak; además rompe el modelo de lectura local que ya usan los endpoints.
- **Usar `username` o `email` como vínculo entre sistemas:** descartada. Son atributos mutables y editables en
  el realm; el vínculo estable es el `sub` de Keycloak (`keycloak_sub`).
- **Mover el alcance institucional o el historial de roles a Keycloak:** descartada. Contradice ADR-0005 y
  llevaría datos de negocio y relaciones multi-tenant a un sistema de identidad que no conoce el dominio.
- **Recibir y sobrescribir toda la fila `usuario` desde el seed en cada ejecución:** descartada. Pisaría
  cambios locales legítimos (por ejemplo DNI, teléfono, alcance o desactivación) y rompería la idempotencia
  segura de la semilla.

## Consecuencias

Positivas:

- Queda explícito qué sistema es autoridad para cada dato y qué columnas de `usuario` son solo proyección de
  lectura.
- Las consultas de perfil y listados no dependen de Keycloak y el modelo de tablas no necesita migraciones.
- La semilla deja de inventar emails/nombres y alinea `admin` y `admin-club` (entre otros) con el realm.
- La sincronización de la proyección preserva datos de negocio e historial, y cualquier divergencia futura se
  puede diagnosticar por `keycloak_sub`.

Negativas:

- Cualquier cambio de identidad hecho directamente en Keycloak (username, email o nombres) no se refleja en
  PostgreSQL hasta el siguiente flujo de sincronización explícito; la reconciliación automática queda como
  pendiente futuro.
- Quien modifique la tabla `usuario` debe recordar que `username`, `email`, `nombre` y `apellido` no son la
  autoridad y que el vínculo canónico es `keycloak_sub`.
- El seed de desarrollo depende de que los cinco usuarios semilla existan en el realm `clubes`; si falta uno,
  falla con un error controlado en lugar de inventar datos.

## Referencias

- `docs/DB-SCHEMA.md` §3.4 y §3.8.
- `docs/adr/0005-roles-keycloak-alcance-db.md`, `docs/adr/0012-postgresql-dedicado-keycloak.md`.
- `backend/ms-backend/src/main/java/com/clubes/backend/keycloak/KeycloakAdminService.java`.
- `backend/ms-backend/src/main/java/com/clubes/backend/seeding/DevSeedService.java`.
