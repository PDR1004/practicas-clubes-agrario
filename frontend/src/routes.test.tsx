import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockAuth = vi.hoisted(() => ({
  authenticated: true,
  roles: ['ADMIN_CLUB'] as string[],
  hasRole: () => true,
  logout: vi.fn(),
}))

const mockAuthMe = vi.hoisted(() => ({
  fetchAuthMe: vi.fn(),
}))

vi.mock('./core/auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('./core/auth/authMe.ts', () => ({
  fetchAuthMe: mockAuthMe.fetchAuthMe,
}))

import { AppRoutes } from './routes.tsx'
import { ApiError } from './core/models/api-error.ts'
import type { Role } from './core/models/role.ts'

const usuarioClub = {
  idUsuario: 3,
  username: 'admin-club',
  nombre: 'Administrador',
  apellido: 'Club',
  email: 'admin-club@clubes.local',
  rol: 'ADMIN_CLUB',
  idLiga: null,
  idClub: 1,
  activo: true,
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('AppRoutes', () => {
  beforeEach(() => {
    mockAuth.authenticated = true
    mockAuth.roles = ['ADMIN_CLUB']
    mockAuthMe.fetchAuthMe.mockReset()
    mockAuthMe.fetchAuthMe.mockResolvedValue(usuarioClub)
  })

  it('la raiz muestra el inicio con la identidad del usuario', async () => {
    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Administrador Club (admin-club)')).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: ADMIN_CLUB')).toBeInTheDocument()
    expect(screen.getByText('Alcance: Club (1)')).toBeInTheDocument()
  })

  it('una ruta inexistente redirige al inicio', async () => {
    renderAt('/esto-no-existe')

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
  })

  it('una seccion sin permiso redirige a /unauthorized', async () => {
    mockAuth.roles = ['DELEGADO'] satisfies Role[]
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
  })

  it('una seccion permitida renderiza su modulo', async () => {
    mockAuth.roles = ['ADMIN_CLUB']
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(screen.getByText('Modulo en construccion.')).toBeInTheDocument()
  })

  it('un 403 de /auth/me muestra acceso denegado, sin menu ni contenido', async () => {
    mockAuthMe.fetchAuthMe.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: 'bff_403',
        description: 'Forbidden',
        message: 'El usuario se encuentra inactivo',
      }),
    )
    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Acceso denegado' })).toBeInTheDocument()
    expect(screen.getByText('El usuario se encuentra inactivo')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Secciones' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Inicio' })).not.toBeInTheDocument()
  })
})
