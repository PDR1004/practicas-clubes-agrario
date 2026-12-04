import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { UNAUTHORIZED_PATH } from '../constants/navigation.ts'
import type { Role } from '../models/role.ts'

type ProtectedRouteProps = {
  children: ReactNode
  /** Si se omite, alcanza con tener sesion. */
  allowedRoles?: readonly Role[]
}

/**
 * Bloquea el acceso sin sesion o sin rol suficiente. El backend vuelve a validar:
 * esto es usabilidad, no la frontera de seguridad (docs/API-CONTRATO.md §2).
 */
export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { authenticated, roles } = useAuth()

  if (!authenticated) {
    return <Navigate to={UNAUTHORIZED_PATH} replace />
  }

  if (allowedRoles && !allowedRoles.some((role) => roles.includes(role))) {
    return <Navigate to={UNAUTHORIZED_PATH} replace />
  }

  return <>{children}</>
}
