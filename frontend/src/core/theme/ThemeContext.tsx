import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type Theme = 'dark' | 'light'

/** Prefijo de la preferencia local de tema por usuario. */
export const THEME_STORAGE_PREFIX = 'clubes:theme:'
/**
 * Hint del ultimo tema activo para el script anti-FOUC de `index.html`.
 * No es fuente de verdad: se reescribe al montar el usuario resuelto.
 */
export const THEME_ACTIVE_HINT_KEY = 'clubes:theme:active'
export const DEFAULT_THEME: Theme = 'dark'

export function themeStorageKey(userKey: string | number): string {
  return `${THEME_STORAGE_PREFIX}${String(userKey)}`
}

function isTheme(value: string | null): value is Theme {
  return value === 'dark' || value === 'light'
}

function readStoredTheme(userKey: string): Theme {
  try {
    const stored = window.localStorage.getItem(themeStorageKey(userKey))
    return isTheme(stored) ? stored : DEFAULT_THEME
  } catch {
    // Sin acceso a localStorage: se usa el tema por defecto sin romper la app.
    return DEFAULT_THEME
  }
}

function persistTheme(userKey: string, theme: Theme): void {
  try {
    window.localStorage.setItem(themeStorageKey(userKey), theme)
    window.localStorage.setItem(THEME_ACTIVE_HINT_KEY, theme)
  } catch {
    // Cuota denegada o storage bloqueado: el tema sigue activo en memoria.
  }
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
}

type ThemeContextValue = {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

type ThemeProviderProps = {
  /**
   * Identidad local del usuario (username o `idUsuario`) que aísla la preferencia
   * de tema en `localStorage` bajo `clubes:theme:<userKey>`.
   */
  userKey: string | number
  children: ReactNode
}

function ThemeProviderState({ userKey, children }: ThemeProviderProps) {
  const normalizedKey = String(userKey)
  const [theme, setThemeState] = useState<Theme>(() => readStoredTheme(normalizedKey))

  useLayoutEffect(() => {
    applyTheme(theme)
    persistTheme(normalizedKey, theme)
  }, [normalizedKey, theme])

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next)
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/**
 * Mantiene el tema claro/oscuro preferido por el usuario actual.
 *
 * La preferencia se guarda solo en `localStorage` por usuario
 * (`clubes:theme:<username|idUsuario>`) hasta que exista persistencia en el perfil
 * backend. `clubes:theme:active` es un hint anti-FOUC, no la fuente de verdad.
 * Cambiar de `userKey` remonta el estado interno para no heredar el tema anterior.
 */
export function ThemeProvider({ userKey, children }: ThemeProviderProps) {
  return (
    <ThemeProviderState key={String(userKey)} userKey={userKey}>
      {children}
    </ThemeProviderState>
  )
}

/** Tema activo y acciones para cambiarlo; requiere estar dentro de `ThemeProvider`. */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider')
  }
  return context
}
