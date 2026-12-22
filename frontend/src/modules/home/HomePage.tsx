import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import { describirInstitucion } from '../../core/auth/authMe.ts'
import { etiquetaRol } from '../../core/models/role.ts'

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
      <p>Rol vigente: {etiquetaRol(user.rol)}</p>
      <p>Institución: {describirInstitucion(user)}</p>
    </section>
  )
}
