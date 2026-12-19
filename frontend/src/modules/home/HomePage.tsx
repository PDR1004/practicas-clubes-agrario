import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'

function describeScope(user: AuthMeResponse): string {
  if (user.idLiga !== null) {
    return `Liga (${user.idLiga})`
  }
  if (user.idClub !== null) {
    return `Club (${user.idClub})`
  }
  return 'Sin alcance'
}

/**
 * Inicio (HU14): muestra la identidad del usuario autenticado, su rol vigente y el
 * alcance institucional resuelto por el backend (GET /api/auth/me).
 */
export function HomePage() {
  const user = useCurrentUser()
  const nombreCompleto = [user.nombre, user.apellido].filter(Boolean).join(' ')

  return (
    <section>
      <h1>Inicio</h1>
      <p>
        {nombreCompleto}
        {user.username ? ` (${user.username})` : ''}
      </p>
      <p>Rol vigente: {user.rol ?? 'Sin rol vigente'}</p>
      <p>Alcance: {describeScope(user)}</p>
    </section>
  )
}
