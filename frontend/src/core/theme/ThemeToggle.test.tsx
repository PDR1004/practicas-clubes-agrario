import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { THEME_ACTIVE_HINT_KEY, ThemeProvider, themeStorageKey } from './ThemeContext.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

function renderToggle(className?: string) {
  return render(
    <ThemeProvider userKey="tester">
      <ThemeToggle className={className} />
    </ThemeProvider>,
  )
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
  })

  it('es un boton compacto accesible con icono de sol en modo oscuro', () => {
    renderToggle('mi-clase')

    const toggle = screen.getByRole('button', { name: 'Cambiar a modo claro' })
    expect(toggle).toHaveAttribute('title', 'Cambiar a modo claro')
    expect(toggle).toHaveClass('mi-clase')
    const icon = toggle.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveClass('lucide-sun')
    expect(screen.queryByRole('group', { name: 'Tema de la interfaz' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Claro' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Oscuro' })).not.toBeInTheDocument()
  })

  it('alterna dark/light actualizando etiqueta, icono y persistencia', async () => {
    renderToggle()

    const toggle = screen.getByRole('button', { name: 'Cambiar a modo claro' })

    await userEvent.click(toggle)

    expect(toggle).toHaveAccessibleName('Cambiar a modo oscuro')
    expect(toggle).toHaveAttribute('title', 'Cambiar a modo oscuro')
    expect(toggle.querySelector('svg')).toHaveClass('lucide-moon')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(themeStorageKey('tester'))).toBe('light')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('light')

    await userEvent.click(toggle)

    expect(toggle).toHaveAccessibleName('Cambiar a modo claro')
    expect(toggle).toHaveAttribute('title', 'Cambiar a modo claro')
    expect(toggle.querySelector('svg')).toHaveClass('lucide-sun')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('tester'))).toBe('dark')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('dark')
  })
})
