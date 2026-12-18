import { Navigate, Route, Routes } from 'react-router-dom'
import { CurrentUserGate } from './core/auth/CurrentUserGate.tsx'
import { HOME_PATH, NAV_ITEMS, UNAUTHORIZED_PATH } from './core/constants/navigation.ts'
import { ProtectedRoute } from './core/guards/ProtectedRoute.tsx'
import { AppLayout } from './core/layout/AppLayout.tsx'
import { UnauthorizedPage } from './modules/auth/UnauthorizedPage.tsx'
import { HomePage } from './modules/home/HomePage.tsx'
import { ModulePlaceholder } from './modules/shared/ModulePlaceholder.tsx'

export function AppRoutes() {
  const moduleItems = NAV_ITEMS.filter((item) => item.path !== HOME_PATH)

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
        <Route index element={<HomePage />} />
        {moduleItems.map((item) => (
          <Route
            key={item.path}
            path={item.path}
            element={
              <ProtectedRoute allowedRoles={item.roles}>
                <ModulePlaceholder title={item.label} />
              </ProtectedRoute>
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
