import { Navigate, Route, Routes } from 'react-router-dom'
import { CurrentUserGate } from './core/auth/CurrentUserGate.tsx'
import { HOME_PATH, NAV_ITEMS, UNAUTHORIZED_PATH } from './core/constants/navigation.ts'
import { ProtectedRoute } from './core/guards/ProtectedRoute.tsx'
import { RoleRoute } from './core/guards/RoleRoute.tsx'
import { AppLayout } from './core/layout/AppLayout.tsx'
import { UnauthorizedPage } from './modules/auth/UnauthorizedPage.tsx'
import { HomePage } from './modules/home/HomePage.tsx'
import { ModulePlaceholder } from './modules/shared/ModulePlaceholder.tsx'
import { CrearUsuarioPage } from './modules/usuarios/CrearUsuarioPage.tsx'
import { UsuarioDetallePage } from './modules/usuarios/UsuarioDetallePage.tsx'
import { UsuariosListPage } from './modules/usuarios/UsuariosListPage.tsx'

const USUARIOS_PATH = '/usuarios'

export function AppRoutes() {
  const inicioItem = NAV_ITEMS.find((item) => item.path === HOME_PATH)
  const inicioRoles = inicioItem?.roles ?? []
  const usuariosItem = NAV_ITEMS.find((item) => item.path === USUARIOS_PATH)
  const usuariosRoles = usuariosItem?.roles ?? []
  const moduleItems = NAV_ITEMS.filter(
    (item) => item.path !== HOME_PATH && item.path !== USUARIOS_PATH,
  )

  return (
    <Routes>
      <Route
        path={HOME_PATH}
        element={
          <ProtectedRoute>
            <CurrentUserGate>
              <AppLayout />
            </CurrentUserGate>
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={
            <RoleRoute allowedRoles={inicioRoles}>
              <HomePage />
            </RoleRoute>
          }
        />
        <Route
          path={USUARIOS_PATH}
          element={
            <RoleRoute allowedRoles={usuariosRoles}>
              <UsuariosListPage />
            </RoleRoute>
          }
        />
        <Route
          path={`${USUARIOS_PATH}/nuevo`}
          element={
            <RoleRoute allowedRoles={usuariosRoles}>
              <CrearUsuarioPage />
            </RoleRoute>
          }
        />
        <Route
          path={`${USUARIOS_PATH}/:id`}
          element={
            <RoleRoute allowedRoles={usuariosRoles}>
              <UsuarioDetallePage />
            </RoleRoute>
          }
        />
        {moduleItems.map((item) => (
          <Route
            key={item.path}
            path={item.path}
            element={
              <RoleRoute allowedRoles={item.roles}>
                <ModulePlaceholder title={item.label} />
              </RoleRoute>
            }
          />
        ))}
      </Route>

      <Route path={UNAUTHORIZED_PATH} element={<UnauthorizedPage />} />

      {/* Ruta inexistente: vuelve al inicio en lugar de dejar la pantalla vacia. */}
      <Route path="*" element={<Navigate to={HOME_PATH} replace />} />
    </Routes>
  )
}
