# `core/` — infraestructura transversal del frontend

Estructura definida en KAN-45. Cada carpeta la completa una tarea distinta del Bloque 0:

| Carpeta | Contenido | Tarea |
|---|---|---|
| `config/` | Configuración leída de variables de entorno (`VITE_*`) | KAN-49 |
| `constants/` | Constantes compartidas (nombre de la app, base del SPA, navegación) | KAN-45, KAN-48 |
| `auth/` | `keycloak-js`, `AuthContext`, `CurrentUserGate`, `authMe`, `userDisplay` y `UserAvatar` (iniciales/nombre visibles reutilizables) | KAN-46 |
| `api/` | `baseApi` e interceptores HTTP (`authInterceptor`, `errorInterceptor`) | KAN-47 |
| `guards/` | `ProtectedRoute`: sesión y roles, redirección a `/unauthorized` | KAN-48 |
| `layout/` | `AppLayout` AppShell de 3 zonas: sidebar colapsable con preferencia persistida y pie con perfil + logout, topbar con título de sección, tema compacto y dropdown de cuenta (`Mi perfil`, `Configuración`, `Cerrar sesión`), drawer móvil; navegación por rol e `InstitutionalBrand` (marca liga/club) y `Breadcrumb` reutilizable para vistas internas | KAN-48 |
| `theme/` | `ThemeProvider`/`useTheme` y `ThemeToggle` compacto (ícono sol/luna) para claro/oscuro por usuario | — |
| `models/` | Tipos compartidos: roles canónicos y envelope de error de la API | KAN-46, KAN-47 |

Las carpetas vacías llevan `.gitkeep` para que existan en el repositorio hasta que su tarea las complete.

Los módulos funcionales (una carpeta por RF/HU) van en `src/modules/`, y no son parte del Bloque 0.

## Tema y tokens visuales

- Los tokens de color están centralizados en `frontend/src/index.css` bajo `:root`/`[data-theme='dark']` y
  `[data-theme='light']`, separados en tema, acento de marca y colores semánticos. El bloque de acento
  (`--accent*`, `--focus-ring`) está pensado para sobrescribirse a futuro con paletas institucionales.
- `theme/ThemeProvider` guarda la preferencia del usuario en `localStorage` bajo `clubes:theme:<username|idUsuario>`
  y aplica `data-theme` + `color-scheme` en `<html>` con `useLayoutEffect`. La clave por usuario evita heredar el tema
  entre sesiones del mismo navegador.
- Limitación actual: la preferencia vive solo en el navegador hasta que exista persistencia de tema en el perfil
  backend. `clubes:theme:active` es únicamente un hint para el script anti-FOUC de `frontend/index.html`; la fuente de
  verdad es la preferencia por usuario y el script lo reescribe al resolver `/auth/me`.
- `theme/ThemeToggle` expone un botón compacto accesible (ícono sol/luna, `aria-label`/`title` dinámico)
  integrado en la topbar.

## Cuenta, avatar y rutas de perfil

- `modules/cuenta/` concentra las vistas de cuenta: `PerfilPage` (`/perfil`) con datos de solo lectura de
  `/auth/me` y acceso a Configuración, y `ConfiguracionPage` (`/configuracion`) con pestañas locales `Perfil`
  (formulario deshabilitado hasta que exista endpoint de autoservicio) y `Apariencia` (tarjetas Claro/Oscuro
  sincronizadas con `ThemeContext`).
- `routes.tsx` registra `/perfil` y `/configuracion` dentro del layout protegido (`ProtectedRoute` +
  `CurrentUserGate` + `AppLayout`) y las autoriza para todos los roles canónicos con `RoleRoute`. No se agregan a
  `NAV_ITEMS` para no alterar el menú de módulos ni el RBAC existente.
- `core/auth/userDisplay.ts` centraliza `obtenerIniciales` y `obtenerNombreVisible`; `core/auth/UserAvatar.tsx`
  renderiza el avatar con iniciales (`role="img"`) y se reutiliza en sidebar, topbar y vistas de cuenta.
- `core/layout/Breadcrumb.tsx` centraliza el breadcrumb reusable (enlaces secundarios, separador discreto y
  segmento actual con `aria-current="page"`): `Inicio > Perfil`/`Configuración` en cuenta,
  `Usuarios > Nuevo usuario` en alta y `Usuarios > Detalle de usuario` en detalle.
- El pie del sidebar muestra el perfil (nombre, rol y avatar) como acceso a `/perfil` junto a un botón de logout
  independiente; en desktop colapsado queda solo el avatar y el logout compacto. La topbar conserva el
  `ThemeToggle` y suma el dropdown accesible de cuenta con `Mi perfil`, `Configuración` y `Cerrar sesión`.
