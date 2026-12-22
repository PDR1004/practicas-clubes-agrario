import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { AccessDeniedPage } from '../../modules/auth/AccessDeniedPage.tsx'
import { ApiError } from '../models/api-error.ts'
import { ThemeProvider } from '../theme/ThemeContext.tsx'
import { useAuth } from './AuthContext.tsx'
import { fetchAuthMe, type AuthMeResponse } from './authMe.ts'

type GateState =
  | { status: 'loading' }
  | { status: 'ready'; user: AuthMeResponse }
  | { status: 'forbidden'; message: string }
  | { status: 'error'; message: string }

const CurrentUserContext = createContext<AuthMeResponse | null>(null)

/** Usuario de la sesion actual (nombre, rol vigente y alcance) resuelto por el backend. */
export function useCurrentUser(): AuthMeResponse {
  const user = useContext(CurrentUserContext)
  if (!user) {
    throw new Error('useCurrentUser debe usarse dentro de CurrentUserGate')
  }
  return user
}

/**
 * Resuelve `GET /api/auth/me` una vez por sesion y decide que se muestra (HU14):
 *
 * - `200`: expone el usuario a la pantalla y deja pasar el layout protegido.
 * - `403` (usuario inactivo o `sub` sin vincular): corta todo con `AccessDeniedPage`,
 *   sin menu ni vistas protegidas (CA2).
 * - red caida o 5xx: error con reintento, sin desloguear.
 */
export function CurrentUserGate({ children }: { children: ReactNode }) {
  const { logout } = useAuth()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<GateState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    fetchAuthMe()
      .then((user) => {
        if (active) {
          setState({ status: 'ready', user })
        }
      })
      .catch((error: unknown) => {
        if (!active) {
          return
        }
        if (error instanceof ApiError && error.status === 403) {
          setState({ status: 'forbidden', message: error.message })
          return
        }
        const message = error instanceof Error ? error.message : 'No se pudo verificar la sesion'
        setState({ status: 'error', message })
      })

    return () => {
      active = false
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((current) => current + 1)
  }, [])

  if (state.status === 'loading') {
    return <p>Verificando sesion...</p>
  }

  if (state.status === 'forbidden') {
    return <AccessDeniedPage message={state.message} onLogout={logout} />
  }

  if (state.status === 'error') {
    return (
      <section>
        <h1>No se pudo verificar la sesion</h1>
        <p>{state.message}</p>
        <button type="button" onClick={retry}>
          Reintentar
        </button>
        <button type="button" onClick={logout}>
          Salir
        </button>
      </section>
    )
  }

  const userKey = state.user.username?.trim() || String(state.user.idUsuario)

  return (
    <CurrentUserContext.Provider value={state.user}>
      <ThemeProvider key={userKey} userKey={userKey}>
        {children}
      </ThemeProvider>
    </CurrentUserContext.Provider>
  )
}
