import { Moon, Sun } from 'lucide-react'
import { useTheme } from './ThemeContext.tsx'

type ThemeToggleProps = {
  className?: string
}

/**
 * Boton compacto de tema claro/oscuro para la topbar.
 * Llama a `toggleTheme` (persistencia por usuario en `ThemeContext`) y expone
 * la accion como `aria-label`/`title`; los estilos los aporta el layout.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme()
  const esOscuro = theme === 'dark'
  const etiqueta = esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'

  return (
    <button
      type="button"
      className={className}
      onClick={toggleTheme}
      aria-label={etiqueta}
      title={etiqueta}
    >
      {esOscuro ? (
        <Sun size={18} aria-hidden="true" />
      ) : (
        <Moon size={18} aria-hidden="true" />
      )}
    </button>
  )
}
