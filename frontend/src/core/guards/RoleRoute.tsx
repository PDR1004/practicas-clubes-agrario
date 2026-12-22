import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useCurrentUser } from '../auth/CurrentUserGate.tsx'
import { UNAUTHORIZED_PATH } from '../constants/navigation.ts'
import type { Role } from '../models/role.ts'

type RoleRouteProps = {
  children: ReactNode
  allowedRoles: readonly Role[]
}

/**
 * Autoriza rutas de modulo segun el rol vigente resuelto por `/auth/me`.
 * La sesion la valida `ProtectedRoute`; el backend vuelve a validar permisos.
 */
export function RoleRoute({ children, allowedRoles }: RoleRouteProps) {
  const user = useCurrentUser()
  const permitido = allowedRoles.some((role) => role === user.rol)

  if (!permitido) {
    return <Navigate to={UNAUTHORIZED_PATH} replace />
  }

  return <>{children}</>
}
