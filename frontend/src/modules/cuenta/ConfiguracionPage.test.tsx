import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'
import { ApiError } from '../../core/models/api-error.ts'
import {
  THEME_ACTIVE_HINT_KEY,
  ThemeProvider,
  themeStorageKey,
} from '../../core/theme/ThemeContext.tsx'
import { ThemeToggle } from '../../core/theme/ThemeToggle.tsx'

const mockCurrentUser = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
  updateUser: vi.fn(),
}))

const apiMocks = vi.hoisted(() => ({
  actualizarPerfil: vi.fn(),
}))

vi.mock('../../core/auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mockCurrentUser.user,
  useUpdateCurrentUser: () => mockCurrentUser.updateUser,
}))

vi.mock('../../core/auth/authMe.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core/auth/authMe.ts')>()
  return { ...actual, actualizarPerfil: apiMocks.actualizarPerfil }
})

import { ConfiguracionPage } from './ConfiguracionPage.tsx'

function makeUser(overrides: Partial<AuthMeResponse> = {}): AuthMeResponse {
  return {
    idUsuario: 3,
    username: 'admin-club',
    nombre: 'Administrador',
    apellido: 'Club',
    email: 'admin-club@clubes.local',
    telefono: '3415551234',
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
    mockCurrentUser.updateUser.mockReset()
    apiMocks.actualizarPerfil.mockReset()
  })

  it('muestra exactamente dos tabs con Perfil activo por defecto, campos habilitados y datos de /auth/me', () => {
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
    expect(telefono).toHaveValue('3415551234')
    for (const campo of [nombre, apellido, email, telefono]) {
      expect(campo).toBeEnabled()
      expect(campo).not.toHaveAttribute('readonly')
    }

    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.queryByText(/edición está deshabilitada/i)).not.toBeInTheDocument()
  })

  it('guarda el perfil con trim, actualiza el usuario en contexto y sincroniza los campos', async () => {
    const user = userEvent.setup()
    const actualizado = makeUser({
      nombre: 'Nuevo Nombre',
      apellido: 'Club',
      email: 'nuevo@clubes.local',
      telefono: '3415559999',
    })
    apiMocks.actualizarPerfil.mockResolvedValue(actualizado)
    renderConfiguracion()

    const nombre = screen.getByLabelText('Nombre')
    const email = screen.getByLabelText('Email')
    const telefono = screen.getByLabelText('Teléfono')
    await user.clear(nombre)
    await user.type(nombre, '  Nuevo Nombre  ')
    await user.clear(email)
    await user.type(email, 'nuevo@clubes.local')
    await user.clear(telefono)
    await user.type(telefono, ' 3415559999 ')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(apiMocks.actualizarPerfil).toHaveBeenCalledWith({
      nombre: 'Nuevo Nombre',
      apellido: 'Club',
      email: 'nuevo@clubes.local',
      telefono: '3415559999',
    })
    await waitFor(() =>
      expect(mockCurrentUser.updateUser).toHaveBeenCalledWith(actualizado),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Perfil actualizado correctamente.',
    )
    expect(nombre).toHaveValue('Nuevo Nombre')
    expect(telefono).toHaveValue('3415559999')
  })

  it('envía telefono vacío para borrar el teléfono y sincroniza el fallback null', async () => {
    const user = userEvent.setup()
    const actualizado = makeUser({ telefono: null })
    apiMocks.actualizarPerfil.mockResolvedValue(actualizado)
    renderConfiguracion()

    const telefono = screen.getByLabelText('Teléfono')
    await user.clear(telefono)
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(apiMocks.actualizarPerfil).toHaveBeenCalledWith({
      nombre: 'Administrador',
      apellido: 'Club',
      email: 'admin-club@clubes.local',
      telefono: '',
    })
    await waitFor(() =>
      expect(mockCurrentUser.updateUser).toHaveBeenCalledWith(actualizado),
    )
    expect(telefono).toHaveValue('')
  })

  it('muestra errores de validación y no envía el PATCH', async () => {
    const user = userEvent.setup()
    renderConfiguracion()

    const nombre = screen.getByLabelText('Nombre')
    const email = screen.getByLabelText('Email')
    await user.clear(nombre)
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El nombre es obligatorio.')
    expect(apiMocks.actualizarPerfil).not.toHaveBeenCalled()

    await user.type(nombre, 'Administrador')
    await user.clear(email)
    await user.type(email, 'correo-invalido')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'El email no tiene un formato válido.',
    )
    expect(apiMocks.actualizarPerfil).not.toHaveBeenCalled()
    expect(email).toHaveValue('correo-invalido')
  })

  it('muestra el error del API sin perder los valores ni actualizar el usuario', async () => {
    const user = userEvent.setup()
    apiMocks.actualizarPerfil.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'bff_409',
        description: 'Conflict',
        message: 'El email ya existe',
      }),
    )
    renderConfiguracion()

    const email = screen.getByLabelText('Email')
    await user.clear(email)
    await user.type(email, 'duplicado@clubes.local')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El email ya existe')
    expect(mockCurrentUser.updateUser).not.toHaveBeenCalled()
    expect(email).toHaveValue('duplicado@clubes.local')
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled()
  })

  it('muestra Guardando... y deshabilita el botón mientras la petición está pendiente', async () => {
    const user = userEvent.setup()
    let resolver!: (user: AuthMeResponse) => void
    apiMocks.actualizarPerfil.mockReturnValue(
      new Promise<AuthMeResponse>((resolve) => {
        resolver = resolve
      }),
    )
    renderConfiguracion()

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const botonGuardando = screen.getByRole('button', { name: 'Guardando...' })
    expect(botonGuardando).toBeDisabled()

    await act(async () => {
      resolver(makeUser({ nombre: 'Guardado' }))
    })

    expect(await screen.findByRole('button', { name: 'Guardar cambios' })).toBeEnabled()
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
