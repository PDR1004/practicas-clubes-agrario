# ADR-0013: Login de producto e identidad del club después de autenticar

- **Estado**: Aceptada
- **Fecha**: 2026-12-19

## Contexto

La plataforma es multi-club: un mismo sistema sirve a varios clubes (y a la liga). El login quedó como tema de
Keycloak con la identidad del Club Agrario Rocamora (escudo, nombre y paleta dorada), el primer club de prueba.
Eso no escala: si otro club empieza a usar la plataforma, el login seguiría mostrando a Agrario; y antes de
autenticar el sistema no sabe a qué club pertenece quien entra, así que no hay tenant que mostrar.

## Decisión

1. El login tiene la identidad del **producto** ("Clubes"), no la de un club: marca geométrica propia, paleta azul
   tinta + teal y un panel con nombre, tagline y capacidades. Sin escudos ni referencias a clubes ni a clubes
   ficticios.
2. `realm.displayName` es `Clubes` (nombre visible y `<title>`). Se cambia en `clubes-realm.json` y en el realm
   vivo por Admin API. No se tocan clientes, roles, usuarios ni flujos de autenticación.
3. No hay selector de clubes en el login. La identidad del club se resuelve **después** de autenticar: el usuario
   puede ser de liga o de un club y su alcance sale de `usuario` / `usuario_rol` (`GET /api/auth/me`, API-CONTRATO
   §5.2).
4. El tema `clubes` (hijo de `keycloak.v2`) sobreescribe `template.ftl` solo para reemplazar el header por el
   panel de producto, y usa `login.css` para el resto de la pantalla.
5. La SPA y el flujo de autenticación no cambian: Keycloak, PKCE, endpoints, JWT y redirecciones quedan igual.

## Alternativas consideradas

- **Branding por club en el login:** descartada. Obligaría a resolver el tenant antes de autenticar (selector o
  subdominio), que está fuera de alcance; el club se identifica mejor después del login.
- **Mantener la marca de Agrario y hacer un login por club:** descartada. La plataforma es una sola y cada club
  no debería tocar la pantalla de acceso.
- **Reemplazar `login.ftl` en vez de `template.ftl`:** innecesario; el header vive en `template.ftl` y el cuerpo
  del formulario no se toca.

## Consecuencias

Positivas:

- Cualquier club entra desde la misma pantalla, sin referencias visuales a Agrario.
- El login queda alineado con el modelo multi-club y con la identidad del software.
- El cambio es solo de tema y del `displayName` del realm; no toca la autenticación.

Negativas:

- `infra/keycloak/themes/clubes/login/template.ftl` es una copia de `keycloak.v2` (Keycloak 26.8.2); al subir
  Keycloak hay que compararla con la del tema base y volver a aplicar el header.
- El shell de la SPA después del login sigue con la identidad del club (`Clubes Agrario`, escudo, dorado); la
  identidad de producto en el resto de la app queda fuera de este ADR.
- Cambiar el `displayName` del realm vivo requiere Admin API (no se recrea el realm); los entornos nuevos lo toman
  del JSON.

## Referencias

- `docs/INFRA.md` §4.
- `infra/keycloak/themes/clubes/login/`, `infra/keycloak/clubes-realm.json`, `infra/docker-compose.yml`.
- `docs/API-CONTRATO.md` §5.2 (`GET /auth/me`).
