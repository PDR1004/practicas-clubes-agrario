# Club Agrario Rocamora — Infraestructura y entorno local

> Fuente: §9.7 del informe y el andamiaje real del repositorio (`infra/`).
> Este documento describe **cómo está montado** el entorno y **cómo levantarlo**. La arquitectura de
> aplicación y sus principios están en `adr/0006`; el modelo de datos, en `DB-SCHEMA.md`.

## 1. Topología

```
Navegador
   │ HTTPS 443 — https://clubes.local
   ▼
Nginx ──► /clubes/ Frontend React (PWA, build estático)
   ├────► /auth/   Keycloak :8080 ──► PostgreSQL :5432 (keycloak_db)
   └────► /api/    BFF :9001 ──► ms-backend :9003 ──► PostgreSQL :5432 (clubes_db)
                            └─► ms-conector :9002 ──► APIs externas
```

Servicios de apoyo: **pgAdmin** (`:5050`) y una instancia PostgreSQL propia para Keycloak (`keycloak_db`).

## 2. Servicios y puertos

Definidos en `infra/docker-compose.yml` (proyecto Compose: `clubes`).

| Servicio Compose | Contenedor | Puerto host → interno | Notas |
|---|---|---|---|
| `web` | `nginx_web` | `80:80`, `443:443` | Nginx: TLS, estáticos y proxy inverso |
| `ms-bff` | `ms-bff` | `9001:9001` | Context path `/bff`; sin persistencia |
| `ms-backend` | `ms-backend` | `9003:9003` | Context path `/backend`; único con JPA |
| `ms-conector` | `ms-conector` | `9004:9002` | Context path `/conector`; sin persistencia |
| `postgres` | `postgres_db` | `5433:5432` | Aloja `clubes_db` (base de la aplicación) |
| `keycloak-db` | `keycloak_db` | — (solo red interna) | PostgreSQL propio de Keycloak (`keycloak_db`) |
| `keycloak` | `keycloak-server` | `8080:8080` | `KC_HTTP_RELATIVE_PATH=auth`; usa `keycloak-db` |
| `pgadmin` | `pgadmin4_ui` | `5050:80` | UI de administración de la base |

Red interna: `clubes_default`. Volúmenes de datos: `clubes_postgres_data` (aplicación) y `clubes_keycloak_data`
(Keycloak).

**Versiones de imagen.** Todas las imágenes están fijadas a una versión explícita (`postgres:16-alpine`,
`nginx:1.27-alpine`, `node:22-alpine`, `keycloak:26.8.2`). Nunca se usa `:latest`: una actualización silenciosa
cambia el comportamiento del stack sin que cambie una línea de código, y ese cambio aparece en una máquina y no
en otra. Para actualizar una imagen se cambia el pin en un PR propio y se vuelve a verificar el stack completo
(KAN-55).

## 3. Nginx (`infra/nginx/default.conf`)

- **`:80`** → `301` a HTTPS.
- **`:443`** con `cert.pem` / `key.pem` montados desde `infra/nginx/ssl/`.
- **`location /clubes/`** → `alias /opt/clubes/` con `try_files $uri $uri/ /clubes/index.html`. Sirve el build de
  Vite copiado dentro de la imagen del frontend.
- **`location = /clubes`** → `301` a `/clubes/`.
- **`location = /`** → `302` a `/clubes/`.
- **`location /`** → `404`. Nada se sirve en la raíz del dominio.
- **`location /api/`** → reescribe `/api/(.*)` a `/bff/$1` y proxya a `http://ms-bff:9001`, propagando
  `Host`, `X-Real-IP`, `X-Forwarded-For` y `X-Forwarded-Proto`.
- **`location /auth/`** → proxya a `http://keycloak:8080/auth/` con `proxy_buffering off` y `proxy_cache off`
  (Keycloak necesita streaming y no cachear).

## 4. Keycloak

- **Realm:** `clubes`, importado automáticamente al primer arranque desde `infra/keycloak/clubes-realm.json`
  (`--import-realm`). El contenedor lo monta en `/opt/keycloak/data/import/clubes-realm.json`: si el realm no
  aparece, revisá primero ese mount. Si el realm ya existe en la base, **no se reimporta**: los cambios del JSON
  no pisan datos existentes.
- **Cliente del frontend:** `clubes-fe`, público, Standard Flow + PKCE.
  `redirectUris` incluyen `https://clubes.local/*` y `http://localhost:5173/*` (puerto de **Vite**).
- **Cliente de administración:** `ms-backend-admin`, confidencial con service account, lo usa `ms-backend` para
  crear usuarios y asignar roles. Necesita dos cosas para poder llamar a la Admin API de Keycloak 26.8+:
  `fullScopeAllowed: true` (para que el token lleve los roles) y el client scope `kc-admin-api` como default
  (26.8 introdujo el chequeo de audiencia de la Admin API). Si falta cualquiera de las dos, la API responde
  `401`. Su secreto es de desarrollo y está en el propio JSON.
- **Roles:** los 5 roles canónicos (`SUPERADMIN`, `ADMIN_CLUB`, `TESORERO`, `DELEGADO`, `ENTRENADOR`), definidos por `adr/0005`, ya están creados en `infra/keycloak/clubes-realm.json`.
- **Usuarios de desarrollo** del realm actual (contraseña de desarrollo: `1234`, definida en `infra/keycloak/clubes-realm.json`):
  - `admin` (SUPERADMIN, id_liga=1)
  - `admin-club` (ADMIN_CLUB, id_club=1)
  - `tesorero` (TESORERO, id_club=1)
  - `delegado` (DELEGADO, id_club=1)
  - `entrenador` (ENTRENADOR, id_club=1)
- **Base de datos:** instancia PostgreSQL propia, contenedor `keycloak-db` (`keycloak_db`), con usuario
  `keycloak` — **no** comparte servidor ni datos con `clubes_db` (`adr/0012`).
- **Tema de login:** `clubes` en `infra/keycloak/themes/clubes/login/` — réplica del login de referencia (repo
  Lovable) con identidad de producto. `theme.properties` hereda de `keycloak.v2`; `template.ftl` (base
  `keycloak.v2` 26.8.2) arma el layout de dos columnas (panel de valor + tarjeta glass) con footer,
  `viewport-fit=cover`, `<title>` «Acceder | Clubes», favicon SVG exacto (`resources/img/favicon.svg`) y carga de
  Inter desde Google Fonts (`preconnect` + stylesheet en el `<head>`); `login.ftl` sobreescribe el formulario
  conservando action/names, con íconos Lucide embebidos, «Recordarme» (si `realm.rememberMe`) y «¿Olvidaste tu
  contraseña?» condicional a `realm.resetPasswordAllowed`; `messages/messages_es.properties` ajusta textos;
  `login.css` usa los tokens oklch del repo (`--background`, `--primary`, `--primary-deep`, `--card`, `--border`,
  `--input`), layout 55/45 (1220 px desde 1500 px), tablet 761–1050 px en 2 columnas reducidas y mobile ≤760 px
  con marca compacta, acceso y luego propuesta de valor. La identidad del club se resuelve **después** de
  autenticar (`adr/0013`). El frontend React usa el mismo ícono en `frontend/public/favicon.svg` +
  `<link rel="icon">` en `frontend/index.html`. Se monta
  `./keycloak/themes:/opt/keycloak/themes:ro` y se activa con `loginTheme: "clubes"`; `displayName: "Clubes"` es el
  nombre visible de la marca y `rememberMe: true` habilita el checkbox (el login conserva su flujo). `internationalizationEnabled` + `supportedLocales: ["es"]` +
  `defaultLocale: "es"` lo muestran en español. **Si el realm ya estaba importado**, el JSON no se reimporta:
  aplicar los cambios de realm por consola/Admin API (`PUT /auth/admin/realms/clubes`) y **recrear** `keycloak` para
  que monte los temas. Si solo se edita un archivo del tema, ojo: el gzip comprimido queda cacheado en el
  contenedor (`/opt/keycloak/data/tmp/kc-gzip-cache`) y sobrevive a un `restart`; hay que **recrear** el contenedor
  para ver el cambio.

## 5. PostgreSQL

Dos instancias separadas, cada una con su contenedor, volumen y credenciales (`adr/0012`):

| Servicio Compose | Contenedor | Base | Rol dueño | Uso |
|---|---|---|---|---|
| `postgres` | `postgres_db` | `clubes_db` | `clubes` (`POSTGRES_USER`) | Dominio de la aplicación |
| `keycloak-db` | `keycloak_db` | `keycloak_db` | `keycloak` (`KEYCLOAK_DB_USER`) | Persistencia de Keycloak |

- `postgres` publica `5433:5432` en el host para herramientas de desarrollo; `keycloak-db` **no publica puerto**:
  solo es alcanzable desde la red interna de Compose (`keycloak` y, si hace falta, `pgadmin`).
- Cada instancia tiene su volumen nombrado: `clubes_postgres_data` (aplicación) y `clubes_keycloak_data`
  (Keycloak). Si se pierde uno, el otro no se ve afectado.
- Ambas usan `postgres:16-alpine` y el mismo healthcheck (`pg_isready`); el servicio `keycloak` depende de
  `keycloak-db` en `healthy`.
- Credenciales distintas: `POSTGRES_*` para la aplicación, `KEYCLOAK_DB*` para Keycloak.

> **Migración desde la versión anterior (una sola vez):** antes `keycloak_db` vivía dentro de `postgres_db`.
> Al levantar esta versión, `keycloak-db` arranca vacío y `--import-realm` reimporta `clubes-realm.json`: los
> `sub` de los usuarios cambian y las filas de `usuario` de `clubes_db` quedan desactualizadas. En desarrollo
> hay que re-sembrar (o recrear los volúmenes, **pierde los datos**); en una puesta en marcha nueva no aplica.
> Los datos viejos de `keycloak_db` que quedaron dentro del volumen de la app ya no se usan.

## 6. Dominio local y certificados

Tres pasos, una sola vez por máquina. **No** se versionan: `.env`, `cert.pem` y `key.pem` están en `.gitignore`.

### 6.1 Variables de entorno

```powershell
Set-Location .\infra
Copy-Item .env.example .env
```

Reemplazar las contraseñas de ejemplo. Variables requeridas por el Compose:

`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `KEYCLOAK_DB`, `KEYCLOAK_DB_USER`,
`KEYCLOAK_DB_PASSWORD`, `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD`, `PGADMIN_DEFAULT_EMAIL`,
`PGADMIN_DEFAULT_PASSWORD`, `KEYCLOAK_ADMIN_CLIENT_ID`, `KEYCLOAK_ADMIN_CLIENT_SECRET`.

`KEYCLOAK_ADMIN_CLIENT_*` son las credenciales del cliente confidencial `ms-backend-admin`, que el backend usa
para administrar usuarios y roles del realm. El secreto de desarrollo está en
`infra/keycloak/clubes-realm.json`.

> pgAdmin rechaza dominios de uso especial (`.local`) en `PGADMIN_DEFAULT_EMAIL`. El Compose ya lo permite con
> `PGADMIN_CONFIG_ALLOW_SPECIAL_EMAIL_DOMAINS: "['local']"`; no cambiar el valor sin cambiar esa línea.

### 6.2 Dominio en el archivo `hosts`

Como administrador, en `C:\Windows\System32\drivers\etc\hosts`:

```text
127.0.0.1 clubes.local
```

### 6.3 Certificado autofirmado

Desde `infra/`:

```powershell
openssl req -x509 -newkey rsa:2048 -nodes `
  -keyout .\nginx\ssl\key.pem `
  -out .\nginx\ssl\cert.pem `
  -days 3650 `
  -subj "/C=AR/ST=ER/L=C del U/O=UTN/CN=clubes.local" `
  -addext "subjectAltName=DNS:clubes.local,DNS:localhost,IP:127.0.0.1"
```

**Cada integrante genera el suyo.** Los pares son independientes y no se comparten: `cert.pem` y `key.pem`
siempre deben ser del **mismo par**. Nunca commitearlos (`git add -f` sería el único modo de romper esto).

### 6.4 Confianza del navegador (opcional)

Doble clic en `infra\nginx\ssl\cert.pem` → *Instalar certificado* → **Equipo local** →
*Entidades de certificación raíz de confianza*. Evita la advertencia de certificado autofirmado.

### 6.5 Confianza de la JVM (obligatorio para los servicios Java)

Los servicios Java validan `https://clubes.local/auth` al descubrir el issuer de Keycloak. **No se desactiva
la validación TLS**: el certificado se importa al `cacerts`.

Esto ya está resuelto en el build de las imágenes: cada `backend/*/Dockerfile` copia `cert.pem` desde el
contexto de build nombrado `certs` y ejecuta `keytool -importcert` sobre el `cacerts` del JRE. El Compose lo
alimenta con `additional_contexts: certs: ./nginx/ssl`.

> Consecuencia: **el build de las imágenes backend requiere que el certificado exista**. Un clon sin
> `infra/nginx/ssl/cert.pem` falla al construir. Y si se corre Spring Boot desde el IDE, el JVM del host
> **no** tiene ese certificado; hay que importarlo también ahí.

## 7. Cómo levantar

Requisitos: Docker Desktop (contenedores Linux) y OpenSSL en el PATH.

```powershell
Set-Location .\infra
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Mientras todavía no exista el frontend compilado, levantar solo la base y la identidad:

```powershell
docker compose up -d postgres keycloak-db pgadmin keycloak
```

Los servicios de aplicación ya tienen código y construyen (`ms-bff`, `ms-backend`, `ms-conector`); el frontend
todavía no tiene `package.json` completo, así que `web` sigue siendo el único que no levanta.

## 7.1 Semilla de desarrollo (perfil `seed`)

La semilla **no es una migración**: vive en el perfil `seed` y no se ejecuta en un arranque normal.

```powershell
Set-Location .\infra
docker compose run --rm -e SPRING_PROFILES_ACTIVE=seed ms-backend
```

El proceso siembra, imprime el conteo de filas y termina con código 0.

Qué crea (idempotente: correrla dos veces deja el mismo estado):

- Catálogo `rol` con los cinco roles canónicos — eso lo hace la migración `V3`, no el seed.
- 1 liga, 1 club, 1 temporada activa, 2 categorías (`2010`, `2011`) y 1 `club_temporada_categoria`.
- Un `usuario` por rol, mapeado al usuario ya existente en Keycloak, con su cargo vigente en `usuario_rol`.
  El `SUPERADMIN` queda con alcance de liga (`id_liga`); los otros cuatro, de club (`id_club`).

Requisitos:

- El realm `clubes` tiene que estar importado en Keycloak (lo hace `--import-realm` en el primer arranque). Si
  falta un usuario, la semilla aborta con un mensaje explícito.
- `KEYCLOAK_ADMIN_CLIENT_SECRET` definido en `.env`.

No crea jugadores, tutores, cuotas ni partidos: eso lo generan las historias de usuario.

Parar sin perder datos:

```powershell
docker compose down
```

> **Nunca** `docker compose down -v` salvo que se quiera borrar la base y el realm. Es irreversible.

## 8. Health checks

| Qué | Dónde |
|---|---|
| Ping del BFF | `https://clubes.local/api/ping` |
| Ping al backend | `https://clubes.local/api/backendping` |
| Ping al conector | `https://clubes.local/api/conectorping` |
| Actuator del BFF | `https://clubes.local/api/metrics/health` → `/bff/metrics/health` |
| Actuator por puerto directo | `http://localhost:9001/bff/metrics/health` — separa "BFF caído" de "Nginx caído" |
| Salud de PostgreSQL | healthcheck del Compose (`pg_isready`) |
| Realm de Keycloak | `https://clubes.local/auth/realms/clubes` |

## 9. Pendientes de infraestructura

1. [HECHO] **Código de aplicación** — los cuatro servicios construyen y el `up --build` completo funciona:
   4 imágenes de aplicación y los 7 contenedores del stack verificados al cerrar la etapa 1 (`KAN-55`; hoy son
   8, se sumó `keycloak_db`), con el CI en verde sobre los tres módulos Maven y el frontend (`KAN-36`). Antes
   de esa etapa, la ausencia de código bloqueaba el `up --build` completo y el CI.
2. [HECHO] **Roles del realm** — los 5 roles canónicos ya están definidos y sin placeholders en `infra/keycloak/clubes-realm.json`.
3. [HECHO] **`directAccessGrantsEnabled`** en `clubes-fe`: cerrado en `false`. El password grant (ROPC) queda
   deshabilitado para que la contraseña nunca atraviese el frontend; el único camino de login es Standard Flow
   con PKCE S256. Se habilitó además `bruteForceProtected` (5 intentos, espera incremental de 60 s hasta 15 min,
   ventana de 12 h) porque sin password grant el realm seguía siendo atacable por el formulario de login.
4. [HECHO] **Migraciones** — definidas en `adr/0009`: Flyway con migraciones versionadas (`V1` a `V3`) y
   `ddl-auto: validate` en todos los entornos; ver `DB-SCHEMA.md` §7. Se aplican al arrancar `ms-backend` y
   quedaron verificadas sobre una base limpia.
5. **JVM del host** sin el certificado (afecta solo a ejecución desde IDE, no a contenedores).
6. **pgAdmin** apunta solo a `postgres_db` (`clubes_db`). Para administrar la base de Keycloak hay que agregar
   una conexión con host `keycloak-db`, puerto `5432`, base `keycloak_db` y usuario `keycloak` (alcanzable por
   la red interna de Compose).
7. **Salida a internet desde `ms-conector`** para el envío por CallMeBot (`api.callmebot.com`): requiere egress
   de red. El `cacerts` de las imágenes conserva las CA públicas, así que el certificado local no interfiere;
   el envío está marcado como *best-effort* y su fallo no debe afectar la notificación interna.
8. **Credenciales de CallMeBot** sin almacenamiento definido (ver `DB-SCHEMA.md` §8): número y API key personal
   por delegado. Sin esa decisión, el canal automático no se puede implementar.

## 10. Documentación de API (OpenAPI / Swagger UI)

`ms-backend` y `ms-bff` publican su documentación OpenAPI con **springdoc-openapi** y la UI de Swagger.
`ms-conector` no la publica.

| Qué | Dónde |
|---|---|
| Swagger UI de `ms-backend` | `http://localhost:9003/backend/swagger-ui/index.html` |
| OpenAPI JSON de `ms-backend` | `http://localhost:9003/backend/v3/api-docs` |
| Swagger UI de `ms-bff` | `http://localhost:9001/bff/swagger-ui/index.html` |
| OpenAPI JSON de `ms-bff` | `http://localhost:9001/bff/v3/api-docs` |

**Cómo se levanta.** Swagger UI no es un servicio aparte: viaja con `ms-backend` y `ms-bff` (springdoc es una
dependencia de cada módulo). Con el stack arriba ya está disponible:

```powershell
Set-Location .\infra
docker compose up -d --build
```

Si el stack ya estaba corriendo y recién traés estos cambios, reconstruí solo los dos servicios:

```powershell
docker compose up -d --build ms-backend ms-bff
```

- Las rutas de documentación quedan **sin autenticación** en `SecurityConfig` (`/v3/api-docs/**`,
  `/swagger-ui/**`, `/swagger-ui.html`).
- En la UI, el botón **Authorize** usa el esquema `bearerAuth`: se pega el access token de Keycloak para probar
  los endpoints protegidos. Primero hay que loguearse en `https://clubes.local/clubes/`; como el login es
  Authorization Code + PKCE (sin password grant), el token se copia del navegador: DevTools → Network →
  cualquier request a `/api/...` → header `Authorization`.
- Se apaga con `SPRINGDOC_ENABLED=false` (default `true`); sirve para no exponerla en un despliegue real.
- El contrato de referencia sigue siendo `docs/API-CONTRATO.md`. La UI se genera desde los controllers y es una
  ayuda para probar, no reemplaza el contrato.
