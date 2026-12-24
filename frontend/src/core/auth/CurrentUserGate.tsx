import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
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

type CurrentUserContextValue = {
  user: AuthMeResponse
  updateUser: (user: AuthMeResponse) => void
}

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null)

function useCurrentUserContext(): CurrentUserContextValue {
  const context = useContext(CurrentUserContext)
  if (!context) {
    throw new Error('useCurrentUser debe usarse dentro de CurrentUserGate')
  }
  return context
}

/** Usuario de la sesion actual (nombre, rol vigente y alcance) resuelto por el backend. */
export function useCurrentUser(): AuthMeResponse {
  return useCurrentUserContext().user
}

/** Permite reflejar en toda la SPA un usuario actualizado sin refetch. */
export function useUpdateCurrentUser(): (user: AuthMeResponse) => void {
  const context = useContext(CurrentUserContext)
  if (!context) {
    throw new Error('useUpdateCurrentUser debe usarse dentro de CurrentUserGate')
  }
  return context.updateUser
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

  const updateUser = useCallback((user: AuthMeResponse) => {
    setState({ status: 'ready', user })
  }, [])

  const contextValue = useMemo<CurrentUserContextValue | null>(
    () => (state.status === 'ready' ? { user: state.user, updateUser } : null),
    [state, updateUser],
  )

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
    <CurrentUserContext.Provider value={contextValue}>
      <ThemeProvider key={userKey} userKey={userKey}>
        {children}
      </ThemeProvider>
    </CurrentUserContext.Provider>
  )
}
