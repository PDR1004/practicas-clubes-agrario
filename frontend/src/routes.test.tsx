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

vi.mock('./core/auth/authMe.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./core/auth/authMe.ts')>()
  return { ...actual, fetchAuthMe: mockAuthMe.fetchAuthMe }
})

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
import { CANONICAL_ROLES, type Role } from './core/models/role.ts'

const usuarioClub = {
  idUsuario: 3,
  username: 'admin-club',
  nombre: 'Administrador',
  apellido: 'Club',
  email: 'admin-club@clubes.local',
  rol: 'ADMIN_CLUB' as string | null,
  idLiga: null as number | null,
  idClub: 1 as number | null,
  nombreLiga: null as string | null,
  nombreClub: 'Club Agrario Rocamora' as string | null,
  activo: true,
}

function makeUsuario(rol: Role | null) {
  if (rol === 'SUPERADMIN') {
    return {
      ...usuarioClub,
      idUsuario: 1,
      username: 'superadmin',
      nombre: 'Super',
      apellido: 'Admin',
      email: 'superadmin@clubes.local',
      rol: 'SUPERADMIN',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
    }
  }
  return { ...usuarioClub, rol }
}

function setUsuario(rol: Role | null) {
  mockAuth.roles = rol ? [rol] : []
  mockAuthMe.fetchAuthMe.mockResolvedValue(makeUsuario(rol))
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
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
    mockAuth.authenticated = true
    mockAuth.roles = ['ADMIN_CLUB']
    mockAuthMe.fetchAuthMe.mockReset()
    setUsuario('ADMIN_CLUB')
    mockUsuariosApi.fetchUsuarios.mockReset().mockResolvedValue([])
    mockUsuariosApi.fetchUsuario.mockReset().mockResolvedValue(detalleUsuario)
    mockUsuariosApi.fetchCategoriasUsuario.mockReset().mockResolvedValue({
      idUsuario: 5,
      rolVigente: 'TESORERO',
      asignadas: [],
      disponibles: [],
    })
  })

  it('la raiz muestra el resumen KPI de ejemplo para un usuario de club', async () => {
    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Resumen general de la institución')).toBeInTheDocument()
    expect(screen.getByText('Ejemplo visual')).toBeInTheDocument()
    expect(screen.getByText('Temporada 2026')).toBeInTheDocument()
    expect(screen.getByText('Jugadores activos')).toBeInTheDocument()
    expect(screen.getByText('Recaudación')).toBeInTheDocument()
    expect(screen.queryByText('Rol vigente: Admin de Club')).not.toBeInTheDocument()
  })

  it('home de SUPERADMIN mantiene la vista actual de liga', async () => {
    setUsuario('SUPERADMIN')
    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: Superadmin')).toBeInTheDocument()
    expect(screen.getByText('Institución: Liga de Desarrollo')).toBeInTheDocument()
    expect(screen.queryByText(/Liga \(4\)/)).not.toBeInTheDocument()
    expect(screen.queryByText('Ejemplo visual')).not.toBeInTheDocument()
  })

  it('una ruta inexistente redirige al inicio', async () => {
    renderAt('/esto-no-existe')

    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
  })

  it('una seccion sin permiso redirige a /unauthorized', async () => {
    setUsuario('DELEGADO')
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
  })

  it('el guard usa el rol vigente de /auth/me aunque el token viejo tenga ADMIN_CLUB', async () => {
    mockAuth.roles = ['ADMIN_CLUB']
    mockAuthMe.fetchAuthMe.mockResolvedValue(makeUsuario('DELEGADO'))
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
  })

  it('las rutas de usuarios redirigen a /unauthorized para roles sin permiso', async () => {
    setUsuario('DELEGADO')
    const primera = renderAt('/usuarios/nuevo')

    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
    primera.unmount()

    renderAt('/usuarios/5')
    expect(await screen.findByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
  })

  it('SUPERADMIN no accede por URL directa a padron, fichajes, cuotas ni convocatorias', async () => {
    setUsuario('SUPERADMIN')

    for (const path of ['/padron', '/fichajes', '/cuotas', '/convocatorias']) {
      const vista = renderAt(path)
      expect(
        await screen.findByRole('heading', { name: 'Sin autorizacion' }),
      ).toBeInTheDocument()
      vista.unmount()
    }
  })

  it('SUPERADMIN accede a /partidos y /usuarios', async () => {
    setUsuario('SUPERADMIN')
    const partidos = renderAt('/partidos')

    expect(await screen.findByRole('heading', { name: 'Partidos' })).toBeInTheDocument()
    expect(screen.getByText('Módulo en construcción.')).toBeInTheDocument()
    partidos.unmount()

    renderAt('/usuarios')
    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(await screen.findByText('Todavía no hay usuarios registrados.')).toBeInTheDocument()
  })

  it('una seccion permitida para ADMIN_CLUB renderiza su modulo real', async () => {
    setUsuario('ADMIN_CLUB')
    renderAt('/usuarios')

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(await screen.findByText('Todavía no hay usuarios registrados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuevo usuario' })).toBeInTheDocument()
  })

  it('ADMIN_CLUB accede a /padron y renderiza el placeholder', async () => {
    setUsuario('ADMIN_CLUB')
    renderAt('/padron')

    expect(await screen.findByRole('heading', { name: 'Padrón' })).toBeInTheDocument()
    expect(screen.getByText('Módulo en construcción.')).toBeInTheDocument()
  })

  it('/usuarios/nuevo esta permitida para ADMIN_CLUB y SUPERADMIN', async () => {
    setUsuario('ADMIN_CLUB')
    const primera = renderAt('/usuarios/nuevo')

    expect(await screen.findByRole('heading', { name: 'Nuevo usuario' })).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    primera.unmount()

    setUsuario('SUPERADMIN')
    renderAt('/usuarios/nuevo')
    expect(await screen.findByRole('heading', { name: 'Nuevo usuario' })).toBeInTheDocument()
  })

  it('/usuarios/:id esta permitida y renderiza el detalle', async () => {
    setUsuario('SUPERADMIN')
    renderAt('/usuarios/5')

    expect(await screen.findByRole('heading', { name: 'Detalle de usuario' })).toBeInTheDocument()
    expect(await screen.findByText(/tesorero · Tito Soro/)).toBeInTheDocument()
    const resumen = screen.getByRole('group', { name: 'Resumen del usuario' })
    expect(within(resumen).getByText('Tesorero')).toBeInTheDocument()
    expect(within(resumen).getByText('Alcance: Club Agrario Rocamora')).toBeInTheDocument()
    expect(screen.queryByText('Club (1)')).not.toBeInTheDocument()
  })

  it('/perfil es accesible para todos los roles canonicos con la vista real', async () => {
    for (const rol of CANONICAL_ROLES) {
      setUsuario(rol)
      const vista = renderAt('/perfil')
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Perfil' }),
      ).toBeInTheDocument()
      expect(
        screen.getByText('Visualizá y gestioná la información de tu cuenta.'),
      ).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Editar perfil' })).toHaveAttribute(
        'href',
        '/configuracion',
      )
      vista.unmount()
    }
  })

  it('/configuracion es accesible para todos los roles canonicos y abre Perfil por defecto', async () => {
    for (const rol of CANONICAL_ROLES) {
      setUsuario(rol)
      const vista = renderAt('/configuracion')
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Perfil' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'Perfil' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      expect(screen.getByRole('tab', { name: 'Apariencia' })).toHaveAttribute(
        'aria-selected',
        'false',
      )
      expect(screen.getByText('Actualizá tu información personal.')).toBeInTheDocument()
      vista.unmount()
    }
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
