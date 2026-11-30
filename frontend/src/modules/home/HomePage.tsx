import { useAuth } from '../../core/auth/AuthContext.tsx'

export function HomePage() {
  const { roles } = useAuth()

  return (
    <section>
      <h1>Inicio</h1>
      <p>Sesion iniciada con {roles.length === 1 ? 'la rol' : 'las roles'}:</p>
      <ul>
        {roles.map((role) => (
          <li key={role}>{role}</li>
        ))}
      </ul>
    </section>
  )
}
