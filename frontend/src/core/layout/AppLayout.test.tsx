import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../auth/authMe.ts'

const mockAuth = vi.hoisted(() => ({
  authenticated: true,
  roles: [] as string[],
  hasRole: () => true,
  logout: vi.fn(),
}))

const mockCurrentUser = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('../auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mockCurrentUser.user,
}))

import { AppLayout } from './AppLayout.tsx'
import { ThemeProvider, THEME_ACTIVE_HINT_KEY, themeStorageKey } from '../theme/ThemeContext.tsx'

function makeUser(overrides: Partial<AuthMeResponse> = {}): AuthMeResponse {
  return {
    idUsuario: 3,
    username: 'admin-club',
    nombre: 'Administrador',
    apellido: 'Club',
    email: 'admin-club@clubes.local',
    rol: 'ADMIN_CLUB',
    idLiga: null,
    idClub: 1,
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
    activo: true,
    ...overrides,
  }
}

function renderLayout() {
  const userKey = mockCurrentUser.user?.username?.trim() || String(mockCurrentUser.user?.idUsuario ?? 'anon')
  return render(
    <ThemeProvider userKey={userKey}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<p>contenido del hijo</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

function navLabels(): string[] {
  const nav = screen.getByRole('navigation', { name: 'Secciones' })
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent?.trim() ?? '')
}

describe('AppLayout', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
    mockAuth.roles = []
    mockAuth.logout.mockReset()
    mockCurrentUser.user = makeUser()
  })

  it('renderiza el outlet y el branding del club con su escudo', () => {
    renderLayout()

    expect(screen.getByText('contenido del hijo')).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Club Agrario Rocamora')
    expect(screen.queryByText('Clubes Agrario')).not.toBeInTheDocument()
    const escudo = screen.getByRole('img', { name: 'Escudo de Club Agrario Rocamora' })
    expect(escudo).toBeInTheDocument()
  })

  it('usa el nombre real del club y el fallback cuando falta', () => {
    mockCurrentUser.user = makeUser({ nombreClub: 'Club Atlético Rocamora' })
    const primero = renderLayout()

    expect(screen.getByRole('banner')).toHaveTextContent('Club Atlético Rocamora')
    expect(
      screen.getByRole('img', { name: 'Escudo de Club Atlético Rocamora' }),
    ).toBeInTheDocument()
    primero.unmount()

    mockCurrentUser.user = makeUser({ nombreClub: null })
    renderLayout()

    expect(screen.getByRole('banner')).toHaveTextContent('Club')
    expect(screen.getByRole('img', { name: 'Escudo de Club' })).toBeInTheDocument()
  })

  it('resuelve el branding por alcance idLiga/idClub y no por el nombre del rol', () => {
    mockCurrentUser.user = makeUser({
      rol: 'ADMIN_CLUB',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
    })
    const liga = renderLayout()

    const headerLiga = screen.getByRole('banner')
    expect(headerLiga).toHaveTextContent('Liga de Desarrollo')
    expect(headerLiga.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByAltText(/Escudo/)).not.toBeInTheDocument()
    liga.unmount()

    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      idLiga: null,
      idClub: 1,
      nombreLiga: null,
      nombreClub: 'Club Agrario Rocamora',
    })
    renderLayout()

    expect(screen.getByRole('banner')).toHaveTextContent('Club Agrario Rocamora')
    expect(
      screen.getByRole('img', { name: 'Escudo de Club Agrario Rocamora' }),
    ).toBeInTheDocument()
  })

  it('ofrece el selector de tema accesible en el sidebar y cambia el tema', async () => {
    renderLayout()

    const group = screen.getByRole('group', { name: 'Tema de la interfaz' })
    const claro = within(group).getByRole('button', { name: 'Claro' })
    const oscuro = within(group).getByRole('button', { name: 'Oscuro' })
    expect(oscuro).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(claro)

    expect(claro).toHaveAttribute('aria-pressed', 'true')
    expect(oscuro).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(themeStorageKey('admin-club'))).toBe('light')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('light')
  })

  it('SUPERADMIN ve solo Inicio, Partidos y Usuarios con branding neutro de liga', () => {
    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
    })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Partidos', 'Usuarios'])
    const header = screen.getByRole('banner')
    expect(header).toHaveTextContent('Liga de Desarrollo')
    expect(header).not.toHaveTextContent('Clubes Agrario')
    expect(header).not.toHaveTextContent('Club Agrario Rocamora')
    expect(header.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByAltText(/Escudo/)).not.toBeInTheDocument()
  })

  it('SUPERADMIN sin nombre de liga usa el fallback Gestión de Liga', () => {
    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      idLiga: 4,
      idClub: null,
      nombreLiga: null,
      nombreClub: null,
    })

    renderLayout()

    expect(screen.getByRole('banner')).toHaveTextContent('Gestión de Liga')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('ADMIN_CLUB ve los 7 modulos con el branding del club', () => {
    renderLayout()

    expect(navLabels()).toEqual([
      'Inicio',
      'Padron',
      'Fichajes',
      'Cuotas',
      'Partidos',
      'Convocatorias',
      'Usuarios',
    ])
    expect(screen.getByRole('banner')).toHaveTextContent('Club Agrario Rocamora')
    expect(
      screen.getByRole('img', { name: 'Escudo de Club Agrario Rocamora' }),
    ).toBeInTheDocument()
  })

  it('TESORERO ve Inicio, Padron y Cuotas', () => {
    mockCurrentUser.user = makeUser({ rol: 'TESORERO' })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Padron', 'Cuotas'])
  })

  it('DELEGADO ve Inicio, Padron, Fichajes, Partidos y Convocatorias', () => {
    mockCurrentUser.user = makeUser({ rol: 'DELEGADO' })

    renderLayout()

    expect(navLabels()).toEqual([
      'Inicio',
      'Padron',
      'Fichajes',
      'Partidos',
      'Convocatorias',
    ])
  })

  it('ENTRENADOR ve Inicio, Padron y Convocatorias', () => {
    mockCurrentUser.user = makeUser({ rol: 'ENTRENADOR' })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Padron', 'Convocatorias'])
  })

  it('arma la navegacion con el rol vigente de /auth/me y no con los roles del token', () => {
    mockAuth.roles = ['SUPERADMIN']
    mockCurrentUser.user = makeUser({ rol: 'TESORERO' })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Padron', 'Cuotas'])
  })

  it('el boton Salir dispara el logout', async () => {
    renderLayout()

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }))

    expect(mockAuth.logout).toHaveBeenCalledOnce()
  })
})
