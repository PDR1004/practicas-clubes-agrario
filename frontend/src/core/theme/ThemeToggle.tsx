import { Moon, Sun } from 'lucide-react'
import { useTheme } from './ThemeContext.tsx'

type ThemeToggleProps = {
  className?: string
  buttonClassName?: string
}

/**
 * Selector accesible de tema claro/oscuro para el sidebar.
 * Los estilos los aporta el layout via `className`/`buttonClassName` y los tokens
 * de `index.css`; el estado activo se expone con `aria-pressed`.
 */
export function ThemeToggle({ className, buttonClassName }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme()

  return (
    <div className={className} role="group" aria-label="Tema de la interfaz">
      <button
        type="button"
        className={buttonClassName}
        aria-pressed={theme === 'light'}
        onClick={() => setTheme('light')}
      >
        <Sun size={16} aria-hidden="true" />
        <span>Claro</span>
      </button>
      <button
        type="button"
        className={buttonClassName}
        aria-pressed={theme === 'dark'}
        onClick={() => setTheme('dark')}
      >
        <Moon size={16} aria-hidden="true" />
        <span>Oscuro</span>
      </button>
    </div>
  )
}
