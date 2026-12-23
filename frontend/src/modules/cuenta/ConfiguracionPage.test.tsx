import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'
import {
  THEME_ACTIVE_HINT_KEY,
  ThemeProvider,
  themeStorageKey,
} from '../../core/theme/ThemeContext.tsx'
import { ThemeToggle } from '../../core/theme/ThemeToggle.tsx'

const mockCurrentUser = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../../core/auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mockCurrentUser.user,
}))

import { ConfiguracionPage } from './ConfiguracionPage.tsx'

function makeUser(overrides: Partial<AuthMeResponse> = {}): AuthMeResponse {
  return {
    idUsuario: 3,
    username: 'admin-club',
    nombre: 'Administrador',
    apellido: 'Club',
    email: 'admin-club@clubes.local',
    telefono: null,
    rol: 'ADMIN_CLUB',
    idLiga: null,
    idClub: 1,
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
    activo: true,
    ...overrides,
  }
}

function renderConfiguracion() {
  return render(
    <ThemeProvider userKey="admin-club">
      <div>
        <ThemeToggle />
        <MemoryRouter initialEntries={['/configuracion']}>
          <Routes>
            <Route path="/configuracion" element={<ConfiguracionPage />} />
          </Routes>
        </MemoryRouter>
      </div>
    </ThemeProvider>,
  )
}

describe('ConfiguracionPage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
    document.documentElement.className = ''
    document.body.style.removeProperty('overflow')
    mockCurrentUser.user = makeUser()
  })

  it('muestra exactamente dos tabs con Perfil activo por defecto y los datos de /auth/me', () => {
    renderConfiguracion()

    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Perfil', 'Apariencia'])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false')

    const tabpanel = screen.getByRole('tabpanel')
    expect(tabpanel).toHaveAttribute('aria-labelledby', 'tab-perfil')
    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toBeInTheDocument()
    expect(screen.getByText('Actualizá tu información personal.')).toBeInTheDocument()
    const avatar = screen.getByRole('img', { name: 'Avatar de Administrador Club' })
    expect(avatar).toHaveTextContent('AC')

    const nombre = screen.getByLabelText('Nombre')
    const apellido = screen.getByLabelText('Apellido')
    const email = screen.getByLabelText('Email')
    const telefono = screen.getByLabelText('Teléfono')
    expect(nombre).toHaveValue('Administrador')
    expect(apellido).toHaveValue('Club')
    expect(email).toHaveValue('admin-club@clubes.local')
    expect(telefono).toHaveValue('')
    for (const campo of [nombre, apellido, email, telefono]) {
      expect(campo).toBeDisabled()
    }

    const guardar = screen.getByRole('button', { name: 'Guardar cambios' })
    expect(guardar).toBeDisabled()
    expect(screen.getByRole('note')).toHaveTextContent(/edición está deshabilitada/i)
    expect(screen.getByRole('note')).toHaveTextContent(/endpoint/i)
  })

  it('cambia entre Apariencia y Perfil con las dos unicas pestanas', async () => {
    renderConfiguracion()

    await userEvent.click(screen.getByRole('tab', { name: 'Apariencia' }))

    expect(screen.getByRole('tab', { name: 'Perfil' })).toHaveAttribute(
      'aria-selected',
      'false',
    )
    expect(screen.getByRole('tab', { name: 'Apariencia' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-apariencia')
    expect(screen.getByRole('heading', { level: 1, name: 'Apariencia' })).toBeInTheDocument()
    expect(
      screen.getByText('Personalizá el tema visual de la plataforma.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Tema' })).toBeInTheDocument()

    const claro = screen.getByRole('button', { name: 'Claro' })
    const oscuro = screen.getByRole('button', { name: 'Oscuro' })
    expect(claro.querySelector('svg')).toHaveClass('lucide-sun')
    expect(oscuro.querySelector('svg')).toHaveClass('lucide-moon')
    expect(screen.queryByRole('button', { name: /Sistema/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Preferences|System|Color Scheme/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Perfil' }))

    expect(screen.getByRole('tab', { name: 'Perfil' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Administrador')
  })

  it('sincroniza en vivo las tarjetas Claro/Oscuro con data-theme, storage y el toggle de topbar', async () => {
    renderConfiguracion()

    expect(document.documentElement.dataset.theme).toBe('dark')
    await userEvent.click(screen.getByRole('tab', { name: 'Apariencia' }))
    const claro = screen.getByRole('button', { name: 'Claro' })
    const oscuro = screen.getByRole('button', { name: 'Oscuro' })
    const toggle = screen.getByRole('button', { name: 'Cambiar a modo claro' })
    expect(oscuro).toHaveAttribute('aria-pressed', 'true')
    expect(claro).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(claro)

    expect(claro).toHaveAttribute('aria-pressed', 'true')
    expect(oscuro).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(themeStorageKey('admin-club'))).toBe('light')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('light')
    expect(toggle).toHaveAccessibleName('Cambiar a modo oscuro')

    await userEvent.click(toggle)

    expect(toggle).toHaveAccessibleName('Cambiar a modo claro')
    expect(oscuro).toHaveAttribute('aria-pressed', 'true')
    expect(claro).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('admin-club'))).toBe('dark')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('dark')

    await userEvent.click(claro)
    await userEvent.click(oscuro)

    expect(oscuro).toHaveAttribute('aria-pressed', 'true')
    expect(claro).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('admin-club'))).toBe('dark')
  })

  it('al volver a entrar a /configuracion siempre abre la pestana Perfil', async () => {
    const primera = renderConfiguracion()
    await userEvent.click(screen.getByRole('tab', { name: 'Apariencia' }))
    expect(screen.getByRole('tab', { name: 'Apariencia' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    primera.unmount()

    renderConfiguracion()

    const tabs = within(screen.getByRole('tablist'))
    expect(tabs.getByRole('tab', { name: 'Perfil' })).toHaveAttribute('aria-selected', 'true')
    expect(tabs.getByRole('tab', { name: 'Apariencia' })).toHaveAttribute(
      'aria-selected',
      'false',
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toBeInTheDocument()
  })
})
