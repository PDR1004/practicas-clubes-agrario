# Sistema de Gestión Integral — Club Agrario Rocamora

Prácticas Supervisadas Profesionalizantes (200 h) · UTN FR Concepción del Uruguay
Equipo: Juan Cruz, Agustín Ponce Perez, Ezequiel Martino, Pablo Racigh · Tutor: Adrián Tournour

Plataforma multi-club para la liga: padrón de jugadores y fichajes, cuotas sociales, seguro IAPSER,
fixture y estadísticas, y generación de documentación oficial.

> **La documentación vive en [`docs/`](docs/).** Este README es solo la puerta de entrada: cómo está
> montado el entorno y cómo levantarlo.

---

## Estado del proyecto

**Etapa 1 (preparación técnica) cerrada.** Los tres microservicios y el cliente web tienen código: el frontend
es un SPA React + Vite + TypeScript y el backend son tres módulos Maven con Flyway, Keycloak y tests.
`docker compose up -d --build` levanta los 8 contenedores y la verificación de cierre (`KAN-55`) quedó hecha,
con el CI en verde sobre el frontend y los tres módulos.

En curso: **etapa 2**, con las 22 historias de usuario del Bloque 1. El orden de trabajo, las dependencias y
la trazabilidad RF → HU están en el tablero de Jira (`KAN`).

---

## Stack

| Componente | Tecnología | Puerto host |
|---|---|---|
| Proxy inverso / TLS | Nginx 1.27 | `80`, `443` |
| Cliente web (PWA) | React + Vite | servido en `/clubes/` |
| BFF | Spring Boot 3 · Java 21 | `9001` |
| API de dominio | Spring Boot 3 · Java 21 · JPA | `9003` |
| Conector externo | Spring Boot 3 · Java 21 | `9004` → interno `9002` |
| Identidad (IAM) | Keycloak · OAuth2 / OIDC | `8080` |
| Base de datos (app) | PostgreSQL 16 | `5433` |
| Base de datos (Keycloak) | PostgreSQL 16 | interna |
| Administración de BD | pgAdmin 4 | `5050` |

## Arquitectura

```text
Navegador
   │ HTTPS 443 — https://clubes.local
   ▼
Nginx ──► /clubes/ Frontend React (build estático)
   ├────► /auth/   Keycloak  (Standard Flow + PKCE S256) ──► PostgreSQL 16 · keycloak_db
   └────► /api/    BFF :9001 ──► ms-backend :9003 ──► PostgreSQL 16 · clubes_db
                             └─► ms-conector :9002 ──► APIs externas
```

Keycloak tiene una instancia PostgreSQL propia (`keycloak-db`, base `keycloak_db`), separada de la base de la
aplicación (`clubes_db`, contenedor `postgres_db`): cada una con su volumen, credenciales y healthcheck
(`adr/0012`).

## Estructura del repositorio

```text
.
├─ docs/                     Documentación del proyecto (ver tabla abajo)
├─ frontend/                 Cliente web React + Vite (Dockerfile, src, .env.development/.env.production)
├─ backend/
│  ├─ ms-bff/                BFF (:9001, context path /bff)
│  ├─ ms-backend/            API de dominio (:9003, /backend)
│  └─ ms-conector/           Conector externo (:9002, /conector)
├─ infra/
│  ├─ docker-compose.yml     Servicios, volúmenes y red
│  ├─ nginx/                 default.conf y certificados locales (ssl/, ignorado)
│  ├─ keycloak/              Realm exportado para --import-realm
│  └─ .env.example           Plantilla de variables de entorno
└─ .github/workflows/ci.yml  Pipeline de CI
```

## Documentación

| Documento | Para qué sirve |
|---|---|
| [`docs/CONTEXTO.md`](docs/CONTEXTO.md) | Alcance, roles, RF, reglas de negocio y preguntas abiertas |
| [`docs/DOMINIO.md`](docs/DOMINIO.md) | Entidades, enumeradores y notas de implementación |
| [`docs/DB-SCHEMA.md`](docs/DB-SCHEMA.md) | Mapa entidad→tabla, restricciones en DDL e invariantes |
| [`docs/API-CONTRATO.md`](docs/API-CONTRATO.md) | Contrato HTTP, envelope de errores y accesos (borrador) |
| [`docs/INFRA.md`](docs/INFRA.md) | Topología, puertos, Nginx, Keycloak y certificados |
| [`docs/adr/`](docs/adr/README.md) | 14 decisiones de arquitectura con alternativas y consecuencias |

---

## Puesta en marcha (local)

Requisitos: **Docker Desktop** (contenedores Linux) y **OpenSSL** en el PATH.

Nada de esto se versiona: `infra/.env`, `infra/nginx/ssl/*.pem` y cualquier clave quedan fuera del repo.

### 1. Variables de entorno

```powershell
Set-Location .\infra
Copy-Item .env.example .env
notepad .env
```

Reemplazá las contraseñas de ejemplo. Variables: `POSTGRES_*`, `KEYCLOAK_DB*` (base, usuario y clave del
contenedor `keycloak-db`), `KEYCLOAK_ADMIN*`, `KEYCLOAK_ADMIN_CLIENT_ID` / `KEYCLOAK_ADMIN_CLIENT_SECRET` (cliente que usa
`ms-backend` para administrar usuarios en Keycloak) y `PGADMIN_DEFAULT_*`.

> pgAdmin rechaza dominios de uso especial como `.local`. El Compose ya lo habilita con
> `PGADMIN_CONFIG_ALLOW_SPECIAL_EMAIL_DOMAINS`; no cambies el email sin tocar esa línea.

### 2. Dominio local

Como administrador, en `C:\Windows\System32\drivers\etc\hosts`:

```text
127.0.0.1 clubes.local
```

### 3. Certificado HTTPS local

Desde `infra/`:

```powershell
openssl req -x509 -newkey rsa:2048 -nodes `
  -keyout .\nginx\ssl\key.pem `
  -out .\nginx\ssl\cert.pem `
  -days 3650 `
  -subj "/C=AR/ST=ER/L=C del U/O=UTN/CN=clubes.local" `
  -addext "subjectAltName=DNS:clubes.local,DNS:localhost,IP:127.0.0.1"
```

Cada integrante genera el suyo: `cert.pem` y `key.pem` deben ser **del mismo par** y nunca se commitean.

Opcional para el navegador: doble clic en `infra\nginx\ssl\cert.pem` → instalar en
**Equipo local → Entidades de certificación raíz de confianza**.

> **El certificado también es requisito de build.** Las imágenes Java lo importan al `cacerts` del JRE
> con `keytool` (vía el contexto de build `certs`). Sin `cert.pem`, el build de `backend/*` falla.

### 4. Levantar el entorno

```powershell
docker compose config --quiet
docker compose up -d --build                    # stack completo
docker compose up -d postgres keycloak pgadmin   # solo infraestructura e identidad
docker compose ps
```

Para detener sin perder datos: `docker compose down`.

> **Nunca `docker compose down -v`** salvo que quieras borrar la base y el realm de Keycloak. Es irreversible.

### 5. Frontend en modo desarrollo (hot reload)

Con el stack arriba —Keycloak es necesario para el login—:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

El SPA queda en <http://localhost:5173/clubes/>. El realm autoriza ese origen en `redirectUris`, así que el
login funciona igual que en el stack.

## Accesos

| Qué | Dónde |
|---|---|
| Aplicación web | <https://clubes.local/clubes/> |
| Consola Keycloak | <https://clubes.local/auth/admin> |
| Realm | <https://clubes.local/auth/realms/clubes> |
| pgAdmin | <http://localhost:5050> |
| Ping del BFF | <https://clubes.local/api/ping> |
| Ping al backend | <https://clubes.local/api/backendping> |
| Ping al conector | <https://clubes.local/api/conectorping> |
| Health del BFF | <https://clubes.local/api/metrics/health> |
| Swagger UI del backend | <http://localhost:9003/backend/swagger-ui/index.html> |
| Swagger UI del BFF | <http://localhost:9001/bff/swagger-ui/index.html> |

La UI de Swagger se usa con el botón **Authorize** (`bearerAuth`): se pega el access token de Keycloak. Se apaga con `SPRINGDOC_ENABLED=false`; detalle en [`docs/INFRA.md`](docs/INFRA.md) §10.

Usuarios de desarrollo del realm (contraseña de desarrollo: `1234`, definida en `infra/keycloak/clubes-realm.json`):
- `admin` (SUPERADMIN, id_liga=1)
- `admin-club` (ADMIN_CLUB, id_club=1)
- `tesorero` (TESORERO, id_club=1)
- `delegado` (DELEGADO, id_club=1)
- `entrenador` (ENTRENADOR, id_club=1)

## Flujo de trabajo

- **Conventional Commits**, en español, sin `Co-Authored-By`.
- **Una rama corta por tarea** (`feat/kan-37-estructura-maven`) y PR revisado. Los PRs apuntan a la rama de
  integración vigente (`etapa-2`); nadie empuja directo a `main`.
- **Archivos compartidos** (`docker-compose.yml`, `ci.yml`, `pom.xml`, `.env.example`): avisar antes de tocarlos.
- El backlog y la trazabilidad RF → HU se gestionan en **Jira, proyecto `KAN`**.

## Notas

- El CI corre `npm ci && npm test && npm run build` en el frontend y `mvn test` en los tres módulos Maven,
  tanto en los PRs como en los push a la rama de integración.
- El historial de decisiones y su justificación están en [`docs/adr/`](docs/adr/README.md), no en los commits.
