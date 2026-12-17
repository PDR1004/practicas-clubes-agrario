# ADR-0012: PostgreSQL dedicado para Keycloak

- **Estado**: Aceptada
- **Fecha**: 2026-12-17

## Contexto

El ADR-0008 separó la base de Keycloak (`keycloak_db`) de la de la aplicación (`clubes_db`), pero dentro de
la **misma instancia** PostgreSQL (`postgres_db`), creada con un script de init. Esa separación lógica alcanza
para un entorno de práctica, no para el despliegue real del club: la identidad comparte motor, volumen, salud
y ventana de mantenimiento con los datos de negocio, y un restore o una migración de la base de la aplicación
puede afectar el acceso al sistema.

## Decisión

1. Keycloak usa un **contenedor PostgreSQL propio** (`keycloak-db`, contenedor `keycloak_db`) con imagen
   `postgres:16-alpine`, volumen nombrado `keycloak_data` y healthcheck `pg_isready`.
2. `keycloak` apunta a `keycloak-db` (`KC_DB_URL_HOST: keycloak-db`) y depende de él en `healthy`.
3. `keycloak-db` **no publica puerto al host**: solo es alcanzable desde la red interna de Compose.
4. `postgres` (aplicación) deja de recibir las variables `KEYCLOAK_DB*` y se elimina
   `infra/postgres/init/01-create-keycloak-db.sh`.
5. Se conservan los nombres de variables `KEYCLOAK_DB`, `KEYCLOAK_DB_USER` y `KEYCLOAK_DB_PASSWORD`, así que
   los `.env` existentes siguen funcionando.

## Alternativas consideradas

- **Seguir con dos bases en la misma instancia (ADR-0008):** descartada para el destino real del sistema. Los
  datos de identidad tienen otro ciclo de backup y otra ventana de mantenimiento que los datos del club.
- **Dos motores gestionados en la nube:** mejor para producción de gran escala, pero fuera del alcance de la
  operación del club; el despliegue previsto es un servidor con Docker Compose.
- **Publicar el puerto de `keycloak-db` en el host:** descartada. No hace falta para el funcionamiento y
  expone el motor de identidad; para inspeccionarlo se entra por `docker compose exec`.

## Consecuencias

Positivas:

- Dominio de falla separado: actualizar, reiniciar o restaurar la base de la aplicación no interrumpe el login.
- Backups y credenciales independientes; el motor del IdP no comparte configuración con el de negocio.
- `keycloak_db` ya no aparece dentro de `postgres_db`; cada contenedor tiene un solo dueño y una sola base.

Negativas:

- Un contenedor más (8 en total) y un volumen más (`clubes_keycloak_data`), con su healthcheck y credenciales.
- Los entornos de desarrollo que ya tenían datos de Keycloak en el volumen viejo arrancan con `keycloak-db`
  vacío: `--import-realm` reimporta el realm con `sub` nuevos y las filas de `usuario` de `clubes_db` quedan
  desactualizadas. En desarrollo hay que re-sembrar (o recrear volúmenes, perdiendo datos); en una instalación
  nueva no aplica.
- Dos contenedores en el mismo host no protegen de la caída del host: el respaldo fuera del servidor sigue
  siendo imprescindible.

## Referencias

- Reemplaza a `ADR-0008` (que queda como *Reemplazada*).
- `docs/INFRA.md` §1, §2, §4, §5 y §9.
- `infra/docker-compose.yml`, `infra/.env.example`, `README.md`.
