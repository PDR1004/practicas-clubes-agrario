import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../core/models/api-error.ts'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'
import type { UsuarioDetalle } from './types.ts'

const mocks = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../../core/auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mocks.user,
}))

vi.mock('./usuariosApi.ts', () => ({
  crearUsuario: vi.fn(),
}))

import { crearUsuario } from './usuariosApi.ts'
import { CrearUsuarioPage } from './CrearUsuarioPage.tsx'

const crearUsuarioMock = crearUsuario as unknown as ReturnType<typeof vi.fn>

function makeUser(rol: string): AuthMeResponse {
  return {
    idUsuario: 1,
    username: 'actor',
    nombre: 'Actor',
    apellido: 'Prueba',
    email: 'actor@clubes.local',
    rol,
    idLiga: rol === 'SUPERADMIN' ? 4 : null,
    idClub: rol === 'SUPERADMIN' ? null : 1,
    nombreLiga: rol === 'SUPERADMIN' ? 'Liga de Desarrollo' : null,
    nombreClub: rol === 'SUPERADMIN' ? null : 'Club Agrario Rocamora',
    activo: true,
  }
}

function makeDetalle(overrides: Partial<UsuarioDetalle> = {}): UsuarioDetalle {
  return {
    idUsuario: 9,
    username: 'nuevo',
    email: 'nuevo@clubes.local',
    nombre: 'Nuevo',
    apellido: 'Usuario',
    telefono: null,
    dni: null,
    activo: true,
    rolVigente: 'DELEGADO',
    idLiga: null,
    idClub: 1,
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
    historialRoles: [{ rol: 'DELEGADO', fechaInicio: '2026-01-01', fechaFin: null }],
    categorias: [],
    ...overrides,
  }
}

function DestinoDetalle() {
  const { id } = useParams()
  const location = useLocation()
  return (
    <div>
      <h1>Detalle destino</h1>
      <p>ID destino: {id}</p>
      <p>State destino: {JSON.stringify(location.state)}</p>
    </div>
  )
}

function renderAlta() {
  return render(
    <MemoryRouter initialEntries={['/usuarios/nuevo']}>
      <Routes>
        <Route path="/usuarios/nuevo" element={<CrearUsuarioPage />} />
        <Route path="/usuarios/:id" element={<DestinoDetalle />} />
      </Routes>
    </MemoryRouter>,
  )
}

type UserEventApi = ReturnType<typeof userEvent.setup>

async function completarDatosBasicos(user: UserEventApi, password = 'secreta123') {
  await user.type(screen.getByLabelText('Username'), ' nuevo ')
  await user.type(screen.getByLabelText('Email'), ' nuevo@clubes.local ')
  await user.type(screen.getByLabelText('Nombre'), ' Nuevo ')
  await user.type(screen.getByLabelText('Apellido'), ' Usuario ')
  await user.type(screen.getByLabelText('Contraseña inicial'), password)
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

describe('CrearUsuarioPage', () => {
  beforeEach(() => {
    mocks.user = makeUser('ADMIN_CLUB')
    crearUsuarioMock.mockReset()
  })

  it('ADMIN_CLUB no ve campos de alcance ni el rol SUPERADMIN', () => {
    renderAlta()

    expect(screen.queryByLabelText(/ID de liga/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/ID de club/i)).not.toBeInTheDocument()

    const opciones = screen.getAllByRole('option').map((option) => option.textContent)
    expect(opciones).not.toContain('SUPERADMIN')
    expect(opciones).not.toContain('Superadmin')
    expect(opciones).toEqual([
      'Seleccionar rol',
      'Admin de Club',
      'Tesorero',
      'Delegado',
      'Entrenador',
    ])
    const valores = screen
      .getAllByRole('option')
      .map((option) => (option as HTMLOptionElement).value)
    expect(valores).toEqual(['', 'ADMIN_CLUB', 'TESORERO', 'DELEGADO', 'ENTRENADOR'])
  })

  it('muestra breadcrumb Usuarios > Nuevo usuario sin Inicio ni Volver a usuarios', () => {
    renderAlta()

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    const usuarios = within(breadcrumb).getByRole('link', { name: 'Usuarios' })
    expect(usuarios).toHaveAttribute('href', '/usuarios')
    expect(within(breadcrumb).getByText('Nuevo usuario')).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(breadcrumb).queryByText('Inicio')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Volver a usuarios' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nuevo usuario' })).toBeInTheDocument()
  })

  it('ADMIN_CLUB crea con payload exacto, omite opcionales vacios y navega con state sin password', async () => {
    const user = userEvent.setup()
    const pendiente = deferred<UsuarioDetalle>()
    crearUsuarioMock.mockReturnValue(pendiente.promise)
    renderAlta()

    await completarDatosBasicos(user)
    await user.selectOptions(screen.getByLabelText('Rol'), 'DELEGADO')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(crearUsuarioMock).toHaveBeenCalledWith({
      username: 'nuevo',
      email: 'nuevo@clubes.local',
      nombre: 'Nuevo',
      apellido: 'Usuario',
      passwordInicial: 'secreta123',
      rol: 'DELEGADO',
    })
    const botonEnviando = screen.getByRole('button', { name: 'Creando usuario...' })
    expect(botonEnviando).toBeDisabled()

    pendiente.resolve(makeDetalle())

    expect(await screen.findByRole('heading', { name: 'Detalle destino' })).toBeInTheDocument()
    expect(screen.getByText('ID destino: 9')).toBeInTheDocument()
    expect(screen.getByText(/State destino:.*"creado":true.*"rol":"DELEGADO"/)).toBeInTheDocument()
    expect(screen.queryByText(/secreta123/)).not.toBeInTheDocument()
  })

  it('ADMIN_CLUB usa el campo de contraseña oculto y con autocomplete new-password', () => {
    renderAlta()

    const password = screen.getByLabelText('Contraseña inicial')
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'new-password')
  })

  it('agrupa Crear usuario y Cancelar con la misma base de boton y altura', () => {
    renderAlta()

    const crear = screen.getByRole('button', { name: 'Crear usuario' })
    const cancelar = screen.getByRole('link', { name: 'Cancelar' })

    expect(crear.className).toMatch(/button/)
    expect(cancelar).toHaveAttribute('href', '/usuarios')
    expect(cancelar.className).toMatch(/button/)
    expect(cancelar.className).toMatch(/secondaryButton/)
    expect(crear.parentElement).toBe(cancelar.parentElement)
    expect(crear.parentElement?.className).toMatch(/formActions/)
  })

  it('SUPERADMIN pide idLiga para SUPERADMIN y no envia idClub', async () => {
    const user = userEvent.setup()
    mocks.user = makeUser('SUPERADMIN')
    crearUsuarioMock.mockResolvedValue(
      makeDetalle({
        rolVigente: 'SUPERADMIN',
        idLiga: 4,
        idClub: null,
        nombreLiga: 'Liga de Desarrollo',
        nombreClub: null,
      }),
    )
    renderAlta()

    await completarDatosBasicos(user)
    await user.type(screen.getByLabelText('Teléfono (opcional)'), ' 3415550000 ')
    await user.type(screen.getByLabelText('DNI (opcional)'), ' 30111222 ')
    await user.selectOptions(screen.getByLabelText('Rol'), 'SUPERADMIN')

    expect(screen.getByLabelText('ID de liga')).toBeInTheDocument()
    expect(screen.queryByLabelText('ID de club')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('ID de liga'), '4')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    await waitFor(() =>
      expect(crearUsuarioMock).toHaveBeenCalledWith({
        username: 'nuevo',
        email: 'nuevo@clubes.local',
        nombre: 'Nuevo',
        apellido: 'Usuario',
        telefono: '3415550000',
        dni: '30111222',
        passwordInicial: 'secreta123',
        rol: 'SUPERADMIN',
        idLiga: 4,
      }),
    )
    await screen.findByRole('heading', { name: 'Detalle destino' })
  })

  it('SUPERADMIN pide idClub para roles de club y no envia idLiga', async () => {
    const user = userEvent.setup()
    mocks.user = makeUser('SUPERADMIN')
    crearUsuarioMock.mockResolvedValue(makeDetalle({ rolVigente: 'TESORERO' }))
    renderAlta()

    await completarDatosBasicos(user)
    await user.selectOptions(screen.getByLabelText('Rol'), 'TESORERO')

    expect(screen.getByLabelText('ID de club')).toBeInTheDocument()
    expect(screen.queryByLabelText('ID de liga')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('ID de club'), '2')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    await waitFor(() =>
      expect(crearUsuarioMock).toHaveBeenCalledWith({
        username: 'nuevo',
        email: 'nuevo@clubes.local',
        nombre: 'Nuevo',
        apellido: 'Usuario',
        passwordInicial: 'secreta123',
        rol: 'TESORERO',
        idClub: 2,
      }),
    )
  })

  it('valida requeridos, email, password menor a 8 e IDs enteros positivos', async () => {
    const user = userEvent.setup()
    mocks.user = makeUser('SUPERADMIN')
    renderAlta()

    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Revisá los campos marcados')
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('El username es obligatorio.')).toBeInTheDocument()
    expect(screen.getByText('El email es obligatorio.')).toBeInTheDocument()
    expect(screen.getByText('El nombre es obligatorio.')).toBeInTheDocument()
    expect(screen.getByText('El apellido es obligatorio.')).toBeInTheDocument()
    expect(screen.getByText('El rol es obligatorio.')).toBeInTheDocument()
    expect(crearUsuarioMock).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Username'), 'nuevo')
    await user.type(screen.getByLabelText('Email'), 'no-es-un-email')
    await user.type(screen.getByLabelText('Nombre'), 'Nuevo')
    await user.type(screen.getByLabelText('Apellido'), 'Usuario')
    await user.type(screen.getByLabelText('Contraseña inicial'), 'corta')
    await user.selectOptions(screen.getByLabelText('Rol'), 'TESORERO')
    await user.type(screen.getByLabelText('ID de club'), '0')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(screen.getByText('El email no tiene un formato válido.')).toBeInTheDocument()
    expect(
      screen.getByText('La contraseña inicial debe tener al menos 8 caracteres.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Ingresá un ID de club entero positivo.')).toBeInTheDocument()
    expect(screen.getByLabelText('ID de club')).toHaveAttribute('aria-invalid', 'true')
    expect(crearUsuarioMock).not.toHaveBeenCalled()
  })

  it('valida IDs no enteros para liga', async () => {
    const user = userEvent.setup()
    mocks.user = makeUser('SUPERADMIN')
    renderAlta()

    await completarDatosBasicos(user)
    await user.selectOptions(screen.getByLabelText('Rol'), 'SUPERADMIN')
    await user.type(screen.getByLabelText('ID de liga'), '1.5')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(screen.getByText('Ingresá un ID de liga entero positivo.')).toBeInTheDocument()
    expect(crearUsuarioMock).not.toHaveBeenCalled()
  })

  it('muestra error 409 de duplicado sin romper la pantalla', async () => {
    const user = userEvent.setup()
    crearUsuarioMock.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'bff_409',
        description: 'Conflict',
        message: 'El email ya existe',
      }),
    )
    renderAlta()

    await completarDatosBasicos(user)
    await user.selectOptions(screen.getByLabelText('Rol'), 'ENTRENADOR')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El email ya existe')
    expect(screen.getByRole('button', { name: 'Crear usuario' })).toBeEnabled()
  })

  it('muestra error 422 de regla de negocio', async () => {
    const user = userEvent.setup()
    crearUsuarioMock.mockRejectedValueOnce(
      new ApiError({
        status: 422,
        code: 'bff_422',
        description: 'Unprocessable Entity',
        message: 'El rol requiere alcance de club',
      }),
    )
    renderAlta()

    await completarDatosBasicos(user)
    await user.selectOptions(screen.getByLabelText('Rol'), 'DELEGADO')
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El rol requiere alcance de club',
    )
  })
})
