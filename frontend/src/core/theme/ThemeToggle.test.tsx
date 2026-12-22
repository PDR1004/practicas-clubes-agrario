import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { THEME_ACTIVE_HINT_KEY, ThemeProvider, themeStorageKey } from './ThemeContext.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

function renderToggle() {
  return render(
    <ThemeProvider userKey="tester">
      <ThemeToggle />
    </ThemeProvider>,
  )
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
  })

  it('expone un grupo accesible con botones Claro y Oscuro e iconos', () => {
    renderToggle()

    const group = screen.getByRole('group', { name: 'Tema de la interfaz' })
    const claro = within(group).getByRole('button', { name: 'Claro' })
    const oscuro = within(group).getByRole('button', { name: 'Oscuro' })

    expect(claro.querySelector('svg')).not.toBeNull()
    expect(oscuro.querySelector('svg')).not.toBeNull()
    expect(claro).toHaveAttribute('aria-pressed', 'false')
    expect(oscuro).toHaveAttribute('aria-pressed', 'true')
  })

  it('cambia el tema con un clic y actualiza aria-pressed', async () => {
    renderToggle()

    const group = screen.getByRole('group', { name: 'Tema de la interfaz' })
    const claro = within(group).getByRole('button', { name: 'Claro' })
    const oscuro = within(group).getByRole('button', { name: 'Oscuro' })

    await userEvent.click(claro)

    expect(claro).toHaveAttribute('aria-pressed', 'true')
    expect(oscuro).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(themeStorageKey('tester'))).toBe('light')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('light')

    await userEvent.click(oscuro)

    expect(claro).toHaveAttribute('aria-pressed', 'false')
    expect(oscuro).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('tester'))).toBe('dark')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('dark')
  })
})
