import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../core/models/api-error.ts'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'
import type { CategoriasUsuario, UsuarioDetalle } from './types.ts'

const mocks = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../../core/auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mocks.user,
}))

vi.mock('./usuariosApi.ts', () => ({
  fetchUsuario: vi.fn(),
  actualizarUsuario: vi.fn(),
  cambiarRolUsuario: vi.fn(),
  fetchCategoriasUsuario: vi.fn(),
  asignarCategoriasUsuario: vi.fn(),
}))

import {
  actualizarUsuario,
  asignarCategoriasUsuario,
  cambiarRolUsuario,
  fetchCategoriasUsuario,
  fetchUsuario,
} from './usuariosApi.ts'
import { UsuarioDetallePage } from './UsuarioDetallePage.tsx'

const fetchUsuarioMock = fetchUsuario as unknown as ReturnType<typeof vi.fn>
const actualizarUsuarioMock = actualizarUsuario as unknown as ReturnType<typeof vi.fn>
const cambiarRolUsuarioMock = cambiarRolUsuario as unknown as ReturnType<typeof vi.fn>
const fetchCategoriasMock = fetchCategoriasUsuario as unknown as ReturnType<typeof vi.fn>
const asignarCategoriasMock = asignarCategoriasUsuario as unknown as ReturnType<typeof vi.fn>

const asignadaPrimera = {
  idClubTemporadaCategoria: 7,
  idTemporada: 2,
  anioTemporada: 2026,
  temporadaActiva: true,
  idCategoria: 3,
  categoria: 'Primera',
  activa: true,
  rolEnCategoria: 'DELEGADO',
}

const disponiblePrimera = {
  idClubTemporadaCategoria: 7,
  idTemporada: 2,
  anioTemporada: 2026,
  temporadaActiva: true,
  idCategoria: 3,
  categoria: 'Primera',
  activa: true,
}

const disponibleReserva = {
  idClubTemporadaCategoria: 8,
  idTemporada: 2,
  anioTemporada: 2026,
  temporadaActiva: true,
  idCategoria: 4,
  categoria: 'Reserva',
  activa: true,
}

const categoriasBase: CategoriasUsuario = {
  idUsuario: 5,
  rolVigente: 'DELEGADO',
  asignadas: [asignadaPrimera],
  disponibles: [disponiblePrimera, disponibleReserva],
}

const detalleDelegado: UsuarioDetalle = {
  idUsuario: 5,
  username: 'delegado',
  email: 'delegado@clubes.local',
  nombre: 'Ana',
  apellido: 'Pérez',
  telefono: '3415551234',
  dni: '30111222',
  activo: true,
  rolVigente: 'DELEGADO',
  idLiga: null,
  idClub: 1,
  nombreLiga: null,
  nombreClub: 'Club Agrario Rocamora',
  historialRoles: [
    { rol: 'DELEGADO', fechaInicio: '2025-02-01', fechaFin: null },
    { rol: 'TESORERO', fechaInicio: '2024-01-01', fechaFin: '2025-01-31' },
  ],
  categorias: [asignadaPrimera],
}

const detalleTesorero: UsuarioDetalle = {
  ...detalleDelegado,
  username: 'tesorero',
  email: 'tesorero@clubes.local',
  nombre: 'Tito',
  apellido: 'Soro',
  rolVigente: 'TESORERO',
  historialRoles: [{ rol: 'TESORERO', fechaInicio: '2025-02-01', fechaFin: null }],
  categorias: [],
}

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

function renderDetalle(id = '5', state?: unknown) {
  const entry =
    state === undefined
      ? `/usuarios/${id}`
      : { pathname: `/usuarios/${id}`, state }
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/usuarios" element={<h1>Listado destino</h1>} />
        <Route path="/usuarios/:id" element={<UsuarioDetallePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('UsuarioDetallePage', () => {
  beforeEach(() => {
    mocks.user = makeUser('SUPERADMIN')
    fetchUsuarioMock.mockReset()
    actualizarUsuarioMock.mockReset()
    cambiarRolUsuarioMock.mockReset()
    fetchCategoriasMock.mockReset()
    asignarCategoriasMock.mockReset()
  })

  it('renderiza datos, badges, historial y categorias del usuario', async () => {
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)

    renderDetalle()

    expect(await screen.findByText(/delegado · Ana Pérez/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Detalle de usuario' })).toBeInTheDocument()
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    const usuarios = within(breadcrumb).getByRole('link', { name: 'Usuarios' })
    expect(usuarios).toHaveAttribute('href', '/usuarios')
    expect(within(breadcrumb).getByText('Detalle de usuario')).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(breadcrumb).queryByText('Inicio')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Volver a usuarios' })).not.toBeInTheDocument()
    const resumen = screen.getByRole('group', { name: 'Resumen del usuario' })
    expect(within(resumen).getByText('Rol vigente')).toBeInTheDocument()
    expect(within(resumen).getByText('Delegado')).toBeInTheDocument()
    expect(within(resumen).getByText('Activo')).toBeInTheDocument()
    expect(within(resumen).getByText('Alcance: Club Agrario Rocamora')).toBeInTheDocument()
    expect(screen.queryByText('Club (1)')).not.toBeInTheDocument()
    expect(screen.getByText('delegado@clubes.local')).toBeInTheDocument()
    expect(screen.getByText('3415551234')).toBeInTheDocument()
    expect(screen.getByText('30111222')).toBeInTheDocument()

    const historial = screen.getByRole('region', { name: 'Historial de roles' })
    expect(within(historial).getByText('Delegado')).toBeInTheDocument()
    expect(within(historial).getByText('Tesorero')).toBeInTheDocument()
    expect(within(historial).queryByText('DELEGADO')).not.toBeInTheDocument()
    expect(within(historial).getByText('Vigente')).toBeInTheDocument()
    expect(within(historial).getByText('2025-02-01')).toBeInTheDocument()
    expect(within(historial).getByText('2024-01-01')).toBeInTheDocument()

    const checkboxPrimera = await screen.findByRole('checkbox', { name: /Primera/ })
    const checkboxReserva = screen.getByRole('checkbox', { name: /Reserva/ })
    expect(checkboxPrimera).toBeChecked()
    expect(checkboxReserva).not.toBeChecked()
    expect(screen.getAllByText(/Rol en categoría: Delegado/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Temporada 2026/).length).toBeGreaterThan(0)
  })

  it('maneja un id no numerico con error y breadcrumb al listado', () => {
    renderDetalle('abc')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'El identificador de usuario no es válido.',
    )
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(breadcrumb).getByRole('link', { name: 'Usuarios' })).toHaveAttribute(
      'href',
      '/usuarios',
    )
    expect(within(breadcrumb).getByText('Detalle de usuario')).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('link', { name: 'Volver a usuarios' })).not.toBeInTheDocument()
    expect(fetchUsuarioMock).not.toHaveBeenCalled()
  })

  it('muestra error de carga y permite reintentar', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock
      .mockRejectedValueOnce(
        new ApiError({
          status: 404,
          code: 'bff_404',
          description: 'Not Found',
          message: 'Usuario no encontrado',
        }),
      )
      .mockResolvedValueOnce(detalleTesorero)

    renderDetalle()

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario no encontrado')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText(/tesorero · Tito Soro/)).toBeInTheDocument()
    expect(fetchUsuarioMock).toHaveBeenCalledTimes(2)
  })

  it('edita solo campos modificados y envia telefono/DNI vacios y activo', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleTesorero)
    const actualizado: UsuarioDetalle = {
      ...detalleTesorero,
      telefono: null,
      dni: null,
      activo: false,
    }
    actualizarUsuarioMock.mockResolvedValue(actualizado)

    renderDetalle()
    await screen.findByText(/tesorero · Tito Soro/)

    const guardar = screen.getByRole('button', { name: 'Guardar cambios' })
    expect(guardar).toBeDisabled()

    await user.clear(screen.getByLabelText('Teléfono'))
    await user.clear(screen.getByLabelText('DNI'))
    await user.click(screen.getByLabelText('Usuario activo'))

    expect(guardar).toBeEnabled()
    await user.click(guardar)

    await waitFor(() =>
      expect(actualizarUsuarioMock).toHaveBeenCalledWith(5, {
        telefono: '',
        dni: '',
        activo: false,
      }),
    )
    expect(await screen.findByText('Cambios guardados correctamente.')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
  })

  it('muestra el 422 de auto-bloqueo al intentar desactivarse', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleTesorero)
    actualizarUsuarioMock.mockRejectedValueOnce(
      new ApiError({
        status: 422,
        code: 'bff_422',
        description: 'Unprocessable Entity',
        message: 'No puede desactivar su propio usuario',
      }),
    )

    renderDetalle()
    await screen.findByText(/tesorero · Tito Soro/)

    await user.click(screen.getByLabelText('Usuario activo'))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No puede desactivar su propio usuario',
    )
    expect(screen.getByText(/tesorero · Tito Soro/)).toBeInTheDocument()
  })

  it('filtra las opciones de rol segun actor y alcance', async () => {
    mocks.user = makeUser('ADMIN_CLUB')
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)

    renderDetalle()
    await screen.findByRole('checkbox', { name: /Primera/ })

    const select = screen.getByLabelText('Nuevo rol')
    const opciones = within(select).getAllByRole('option')
    expect(opciones.map((option) => option.textContent)).toEqual([
      'Seleccionar rol',
      'Admin de Club',
      'Tesorero',
      'Entrenador',
    ])
    expect(opciones.map((option) => (option as HTMLOptionElement).value)).toEqual([
      '',
      'ADMIN_CLUB',
      'TESORERO',
      'ENTRENADOR',
    ])
  })

  it('un usuario de liga solo admite SUPERADMIN como rol valido', async () => {
    fetchUsuarioMock.mockResolvedValue({
      ...detalleTesorero,
      rolVigente: 'SUPERADMIN',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
      historialRoles: [{ rol: 'SUPERADMIN', fechaInicio: '2025-02-01', fechaFin: null }],
    })

    renderDetalle()

    expect(await screen.findByText(/tesorero · Tito Soro/)).toBeInTheDocument()
    const resumen = screen.getByRole('group', { name: 'Resumen del usuario' })
    expect(within(resumen).getByText('Superadmin')).toBeInTheDocument()
    expect(within(resumen).getByText('Alcance: Liga de Desarrollo')).toBeInTheDocument()
    expect(screen.queryByText('Liga (4)')).not.toBeInTheDocument()
    expect(
      screen.getByText('No hay roles disponibles para cambiar para este usuario.'),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Nuevo rol')).not.toBeInTheDocument()
  })

  it('pide confirmacion inline antes de cambiar a un rol que limpia categorias', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock
      .mockResolvedValueOnce(categoriasBase)
      .mockResolvedValueOnce({
        ...categoriasBase,
        rolVigente: 'TESORERO',
        asignadas: [],
      })
    const actualizado: UsuarioDetalle = {
      ...detalleDelegado,
      rolVigente: 'TESORERO',
      categorias: [],
      historialRoles: [
        { rol: 'TESORERO', fechaInicio: '2026-01-01', fechaFin: null },
        { rol: 'DELEGADO', fechaInicio: '2025-02-01', fechaFin: '2026-01-01' },
      ],
    }
    cambiarRolUsuarioMock.mockResolvedValue(actualizado)

    renderDetalle()
    await screen.findByRole('checkbox', { name: /Primera/ })

    await user.selectOptions(screen.getByLabelText('Nuevo rol'), 'TESORERO')
    await user.click(screen.getByRole('button', { name: 'Cambiar rol' }))

    const confirmacion = screen.getByRole('group', { name: 'Confirmar cambio de rol' })
    expect(confirmacion).toHaveTextContent('Tesorero')
    expect(confirmacion).toHaveTextContent('Se quitarán 1 categoría')
    expect(cambiarRolUsuarioMock).not.toHaveBeenCalled()

    await user.click(within(confirmacion).getByRole('button', { name: 'Cancelar' }))
    expect(
      screen.queryByRole('group', { name: 'Confirmar cambio de rol' }),
    ).not.toBeInTheDocument()
    expect(cambiarRolUsuarioMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cambiar rol' }))
    const segundaConfirmacion = screen.getByRole('group', { name: 'Confirmar cambio de rol' })
    await user.click(
      within(segundaConfirmacion).getByRole('button', { name: 'Confirmar cambio' }),
    )

    await waitFor(() => expect(cambiarRolUsuarioMock).toHaveBeenCalledWith(5, 'TESORERO'))
    expect(await screen.findByText('Rol actualizado a Tesorero.')).toBeInTheDocument()
    const resumen = screen.getByRole('group', { name: 'Resumen del usuario' })
    expect(within(resumen).getByText('Tesorero')).toBeInTheDocument()

    const historial = screen.getByRole('region', { name: 'Historial de roles' })
    expect(within(historial).getAllByText('2026-01-01')).toHaveLength(2)
    expect(within(historial).getAllByText('Tesorero')).toHaveLength(1)
    expect(within(historial).queryByText('TESORERO')).not.toBeInTheDocument()

    await waitFor(() => expect(fetchCategoriasMock).toHaveBeenCalledTimes(2))
  })

  it('cambia el rol sin confirmacion cuando el nuevo rol tambien usa categorias', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)
    cambiarRolUsuarioMock.mockResolvedValue({
      ...detalleDelegado,
      rolVigente: 'ENTRENADOR',
      historialRoles: [{ rol: 'ENTRENADOR', fechaInicio: '2026-01-01', fechaFin: null }],
    })

    renderDetalle()
    await screen.findByRole('checkbox', { name: /Primera/ })

    await user.selectOptions(screen.getByLabelText('Nuevo rol'), 'ENTRENADOR')
    await user.click(screen.getByRole('button', { name: 'Cambiar rol' }))

    expect(
      screen.queryByRole('group', { name: 'Confirmar cambio de rol' }),
    ).not.toBeInTheDocument()
    await waitFor(() => expect(cambiarRolUsuarioMock).toHaveBeenCalledWith(5, 'ENTRENADOR'))
  })

  it('muestra error de cambio de rol sin romper la pantalla', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)
    cambiarRolUsuarioMock.mockRejectedValueOnce(
      new ApiError({
        status: 422,
        code: 'bff_422',
        description: 'Unprocessable Entity',
        message: 'El usuario ya tiene el rol TESORERO',
      }),
    )

    renderDetalle()
    await screen.findByRole('checkbox', { name: /Primera/ })

    await user.selectOptions(screen.getByLabelText('Nuevo rol'), 'TESORERO')
    await user.click(screen.getByRole('button', { name: 'Cambiar rol' }))
    const confirmacion = screen.getByRole('group', { name: 'Confirmar cambio de rol' })
    await user.click(
      within(confirmacion).getByRole('button', { name: 'Confirmar cambio' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El usuario ya tiene el rol TESORERO',
    )
  })

  it('guarda las categorias seleccionadas con el payload correcto', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)
    asignarCategoriasMock.mockResolvedValue({
      ...categoriasBase,
      asignadas: [
        asignadaPrimera,
        { ...disponibleReserva, rolEnCategoria: 'DELEGADO' },
      ],
    })

    renderDetalle()
    const reserva = await screen.findByRole('checkbox', { name: /Reserva/ })
    expect(reserva).not.toBeChecked()

    await user.click(reserva)
    await user.click(screen.getByRole('button', { name: 'Guardar categorías' }))

    await waitFor(() => expect(asignarCategoriasMock).toHaveBeenCalledWith(5, [7, 8]))
    expect(
      await screen.findByText('Categorías actualizadas correctamente.'),
    ).toBeInTheDocument()
  })

  it('permite guardar el conjunto vacio de categorias', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)
    asignarCategoriasMock.mockResolvedValue({
      ...categoriasBase,
      asignadas: [],
    })

    renderDetalle()
    const primera = await screen.findByRole('checkbox', { name: /Primera/ })
    expect(primera).toBeChecked()

    await user.click(primera)
    await user.click(screen.getByRole('button', { name: 'Guardar categorías' }))

    await waitFor(() => expect(asignarCategoriasMock).toHaveBeenCalledWith(5, []))
    expect(
      await screen.findByText('Categorías actualizadas correctamente.'),
    ).toBeInTheDocument()
  })

  it('muestra error al guardar categorias', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)
    asignarCategoriasMock.mockRejectedValueOnce(
      new ApiError({
        status: 422,
        code: 'bff_422',
        description: 'Unprocessable Entity',
        message: 'La categoría no pertenece al club del usuario',
      }),
    )

    renderDetalle()
    await screen.findByRole('checkbox', { name: /Reserva/ })
    await user.click(screen.getByRole('checkbox', { name: /Reserva/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar categorías' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La categoría no pertenece al club del usuario',
    )
  })

  it('muestra error al cargar categorias y permite reintentar', async () => {
    const user = userEvent.setup()
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock
      .mockRejectedValueOnce(
        new ApiError({
          status: 502,
          code: 'bff_502',
          description: 'Bad Gateway',
          message: 'No se pudieron obtener las categorías',
        }),
      )
      .mockResolvedValueOnce(categoriasBase)

    renderDetalle()

    expect(await screen.findByText('No se pudieron obtener las categorías')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('checkbox', { name: /Primera/ })).toBeChecked()
    expect(fetchCategoriasMock).toHaveBeenCalledTimes(2)
  })

  it('bloquea la edicion de categorias para roles que no las usan', async () => {
    fetchUsuarioMock.mockResolvedValue(detalleTesorero)

    renderDetalle()

    expect(await screen.findByText(/tesorero · Tito Soro/)).toBeInTheDocument()
    expect(screen.getByText(/no admite asignación de categorías/)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /Temporada/ })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Guardar categorías' }),
    ).not.toBeInTheDocument()
    expect(fetchCategoriasMock).not.toHaveBeenCalled()
  })

  it('avisa la creacion y destaca categorias para DELEGADO o ENTRENADOR', async () => {
    fetchUsuarioMock.mockResolvedValue(detalleDelegado)
    fetchCategoriasMock.mockResolvedValue(categoriasBase)

    renderDetalle('5', { creado: true, rol: 'DELEGADO' })

    expect(
      await screen.findByText(/Usuario creado correctamente con el rol Delegado/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Asigná las categorías en la sección Categorías/)).toBeInTheDocument()
    expect(
      await screen.findByText(
        'Asigná las categorías habilitadas para completar el alta de este usuario.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Primera/ })).toBeChecked()
  })

  it('avisa la creacion sin destacar categorias para otros roles', async () => {
    fetchUsuarioMock.mockResolvedValue(detalleTesorero)

    renderDetalle('5', { creado: true, rol: 'TESORERO' })

    expect(await screen.findByText('Usuario creado correctamente con el rol Tesorero.')).toBeInTheDocument()
    expect(
      screen.queryByText(/Asigná las categorías habilitadas/),
    ).not.toBeInTheDocument()
  })
})
