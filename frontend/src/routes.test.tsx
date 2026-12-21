import { render, screen, within } from '@testing-library/react'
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

const mockUsuariosApi = vi.hoisted(() => ({
  fetchUsuarios: vi.fn(),
  fetchUsuario: vi.fn(),
  fetchCategoriasUsuario: vi.fn(),
}))

vi.mock('./core/auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('./core/auth/authMe.ts', () => ({
  fetchAuthMe: mockAuthMe.fetchAuthMe,
}))

vi.mock('./modules/usuarios/usuariosApi.ts', () => ({
  fetchUsuarios: mockUsuariosApi.fetchUsuarios,
  fetchUsuario: mockUsuariosApi.fetchUsuario,
  fetchCategoriasUsuario: mockUsuariosApi.fetchCategoriasUsuario,
  crearUsuario: vi.fn(),
  actualizarUsuario: vi.fn(),
  cambiarRolUsuario: vi.fn(),
  asignarCategoriasUsuario: vi.fn(),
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

const detalleUsuario = {
  idUsuario: 5,
  username: 'tesorero',
  email: 'tesorero@clubes.local',
  nombre: 'Tito',
  apellido: 'Soro',
  telefono: null,
  dni: null,
  activo: true,
  rolVigente: 'TESORERO',
  idLiga: null,
  idClub: 1,
  nombreLiga: null,
  nombreClub: 'Club Agrario Rocamora',
  historialRoles: [{ rol: 'TESORERO', fechaInicio: '2025-01-01', fechaFin: null }],
  categorias: [],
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
    mockUsuariosApi.fetchUsuarios.mockReset().mockResolvedValue([])
    mockUsuariosApi.fetchUsuario.mockReset().mockResolvedValue(detalleUsuario)
    mockUsuariosApi.fetchCategoriasUsuario.mockReset().mockResolvedValue({
      idUsuario: 5,
      rolVigente: 'TESORERO',
      asignadas: [],
      disponibles: [],
    })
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

  it('las rutas de usuarios redirigen a /unauthorized para roles sin permiso', async () => {
    mockAuth.roles = ['DELEGADO'] satisfies Role[]
    const primera = renderAt('/usuarios/nuevo')

    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
    primera.unmount()

    renderAt('/usuarios/5')
    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
  })

  it('una seccion permitida renderiza su modulo real', async () => {
    mockAuth.roles = ['ADMIN_CLUB']
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(await screen.findByText('Todavía no hay usuarios registrados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuevo usuario' })).toBeInTheDocument()
  })

  it('otro modulo permitido sigue renderizando el placeholder', async () => {
    mockAuth.roles = ['ADMIN_CLUB']
    renderAt('/padron')

    expect(await screen.findByRole('heading', { name: 'Padron' })).toBeInTheDocument()
    expect(screen.getByText('Modulo en construccion.')).toBeInTheDocument()
  })

  it('/usuarios/nuevo esta permitida para ADMIN_CLUB y SUPERADMIN', async () => {
    mockAuth.roles = ['ADMIN_CLUB']
    const primera = renderAt('/usuarios/nuevo')

    expect(await screen.findByRole('heading', { name: 'Nuevo usuario' })).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    primera.unmount()

    mockAuth.roles = ['SUPERADMIN']
    renderAt('/usuarios/nuevo')
    expect(await screen.findByRole('heading', { name: 'Nuevo usuario' })).toBeInTheDocument()
  })

  it('/usuarios/:id esta permitida y renderiza el detalle', async () => {
    mockAuth.roles = ['SUPERADMIN']
    renderAt('/usuarios/5')

    expect(await screen.findByRole('heading', { name: 'Detalle de usuario' })).toBeInTheDocument()
    expect(await screen.findByText(/tesorero · Tito Soro/)).toBeInTheDocument()
    const resumen = screen.getByRole('group', { name: 'Resumen del usuario' })
    expect(within(resumen).getByText('Tesorero')).toBeInTheDocument()
    expect(within(resumen).getByText('Alcance: Club Agrario Rocamora')).toBeInTheDocument()
    expect(screen.queryByText('Club (1)')).not.toBeInTheDocument()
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
