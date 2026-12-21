import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../core/models/api-error.ts'

vi.mock('./usuariosApi.ts', () => ({
  fetchUsuarios: vi.fn(),
}))

import { fetchUsuarios } from './usuariosApi.ts'
import { UsuariosListPage } from './UsuariosListPage.tsx'
import type { UsuarioResumen } from './types.ts'

const fetchUsuariosMock = fetchUsuarios as unknown as ReturnType<typeof vi.fn>

const DEBOUNCE_MS = 350

const usuarios: UsuarioResumen[] = [
  {
    idUsuario: 3,
    username: 'admin-club',
    email: 'admin-club@clubes.local',
    nombre: 'Administrador',
    apellido: 'Club',
    telefono: null,
    dni: null,
    activo: true,
    rolVigente: 'ADMIN_CLUB',
    idLiga: null,
    idClub: 1,
  },
  {
    idUsuario: 5,
    username: 'delegado',
    email: 'delegado@clubes.local',
    nombre: 'Ana',
    apellido: 'Pérez',
    telefono: '3415551234',
    dni: '30111222',
    activo: false,
    rolVigente: 'DELEGADO',
    idLiga: 4,
    idClub: null,
  },
]

function renderLista() {
  return render(
    <MemoryRouter initialEntries={['/usuarios']}>
      <Routes>
        <Route path="/usuarios" element={<UsuariosListPage />} />
        <Route path="/usuarios/nuevo" element={<h1>Alta de usuario</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flush() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

async function avanzar(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms)
  })
  await flush()
}

describe('UsuariosListPage', () => {
  beforeEach(() => {
    fetchUsuariosMock.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra el estado de carga y luego el listado con la cantidad de usuarios', async () => {
    const pendiente = deferred<UsuarioResumen[]>()
    fetchUsuariosMock.mockReturnValue(pendiente.promise)

    renderLista()

    const estadoCarga = screen.getByRole('status')
    expect(estadoCarga).toHaveTextContent('Cargando usuarios...')
    expect(estadoCarga).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()

    pendiente.resolve(usuarios)

    expect(await screen.findByText('admin-club')).toBeInTheDocument()
    expect(screen.getByText('Administrador Club')).toBeInTheDocument()
    expect(screen.getByText('delegado@clubes.local')).toBeInTheDocument()
    expect(screen.getByText('Club (1)')).toBeInTheDocument()
    expect(screen.getByText('Liga (4)')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getByText('2 usuarios')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Ver detalle' })[0]).toHaveAttribute(
      'href',
      '/usuarios/3',
    )
  })

  it('usa singular cuando hay un solo usuario sin filtros', async () => {
    fetchUsuariosMock.mockResolvedValue([usuarios[0]])
    renderLista()

    expect(await screen.findByText('1 usuario')).toBeInTheDocument()
  })

  it('retiene el texto, aplica debounce de 350 ms con q recortado y evita consultas duplicadas', async () => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue(usuarios)
    renderLista()
    await flush()
    expect(screen.getByText('admin-club')).toBeInTheDocument()
    fetchUsuariosMock.mockClear()

    const input = screen.getByLabelText('Buscar')
    fireEvent.change(input, { target: { value: 'a' } })
    fireEvent.change(input, { target: { value: 'an' } })
    fireEvent.change(input, { target: { value: ' ana ' } })

    expect(input).toHaveValue(' ana ')
    expect(fetchUsuariosMock).not.toHaveBeenCalled()

    await avanzar(DEBOUNCE_MS - 1)
    expect(fetchUsuariosMock).not.toHaveBeenCalled()

    await avanzar(1)
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(1)
    expect(fetchUsuariosMock).toHaveBeenCalledWith({ q: 'ana' })
    expect(input).toHaveValue(' ana ')

    fireEvent.change(input, { target: { value: ' ana  ' } })
    await avanzar(500)
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(1)
    expect(input).toHaveValue(' ana  ')
  })

  it.each([
    ['username', 'admin-club'],
    ['nombre y apellido', ' Ana Pérez '],
    ['email', 'delegado@clubes.local'],
  ])('envia q recortado al buscar por %s', async (_concepto, termino) => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()
    await flush()
    fetchUsuariosMock.mockClear()

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: termino } })
    await avanzar(DEBOUNCE_MS)

    expect(fetchUsuariosMock).toHaveBeenCalledTimes(1)
    expect(fetchUsuariosMock).toHaveBeenCalledWith({ q: termino.trim() })
  })

  it('aplica Rol y Estado de inmediato y combina q, rol y activo sin boton Filtrar', async () => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue(usuarios)
    renderLista()
    await flush()
    fetchUsuariosMock.mockClear()

    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: ' ana ' } })
    await avanzar(DEBOUNCE_MS)
    expect(fetchUsuariosMock).toHaveBeenLastCalledWith({ q: 'ana' })

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await flush()
    expect(fetchUsuariosMock).toHaveBeenLastCalledWith({ rol: 'DELEGADO', q: 'ana' })

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'true' } })
    await flush()
    expect(fetchUsuariosMock).toHaveBeenLastCalledWith({
      rol: 'DELEGADO',
      activo: true,
      q: 'ana',
    })
  })

  it('cancela el debounce pendiente al cambiar un select y consulta una sola vez con el texto actual', async () => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue(usuarios)
    renderLista()
    await flush()
    fetchUsuariosMock.mockClear()

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: '  ana  ' } })
    await avanzar(200)
    expect(fetchUsuariosMock).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await flush()

    expect(fetchUsuariosMock).toHaveBeenCalledTimes(1)
    expect(fetchUsuariosMock).toHaveBeenCalledWith({ rol: 'DELEGADO', q: 'ana' })

    await avanzar(500)
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Buscar')).toHaveValue('  ana  ')
  })

  it('Limpiar filtros cancela el debounce pendiente, restablece campos y consulta sin parametros una sola vez', async () => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue(usuarios)
    renderLista()
    await flush()
    fetchUsuariosMock.mockClear()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'TESORERO' } })
    await flush()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'false' } })
    await flush()

    expect(fetchUsuariosMock).toHaveBeenLastCalledWith({
      rol: 'TESORERO',
      activo: false,
    })

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'ana' } })
    await avanzar(100)
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(2)

    const limpiar = screen.getByRole('button', { name: 'Limpiar filtros' })
    fireEvent.click(limpiar)
    await flush()

    expect(screen.getByLabelText('Buscar')).toHaveValue('')
    expect(screen.getByLabelText('Rol')).toHaveValue('')
    expect(screen.getByLabelText('Estado')).toHaveValue('')
    expect(limpiar).toBeDisabled()
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(3)
    expect(fetchUsuariosMock).toHaveBeenLastCalledWith({})

    await avanzar(500)
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(3)
  })

  it('Limpiar filtros con texto aun no aplicado no deja una consulta diferida', async () => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue(usuarios)
    renderLista()
    await flush()
    fetchUsuariosMock.mockClear()

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'ana' } })
    await avanzar(100)

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    await flush()

    expect(screen.getByLabelText('Buscar')).toHaveValue('')
    expect(fetchUsuariosMock).not.toHaveBeenCalled()

    await avanzar(500)
    expect(fetchUsuariosMock).not.toHaveBeenCalled()
  })

  it('muestra N de M usuarios cuando se conoce el total sin filtrar', async () => {
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockResolvedValueOnce([usuarios[1]])
    renderLista()

    expect(await screen.findByText('2 usuarios')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })

    expect(await screen.findByText('1 de 2 usuarios')).toBeInTheDocument()
    expect(screen.getByText('delegado')).toBeInTheDocument()
  })

  it('usa N usuarios encontrados cuando el total sin filtrar todavia es desconocido', async () => {
    const inicial = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockReturnValueOnce(inicial.promise)
      .mockResolvedValueOnce(usuarios)
    renderLista()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando usuarios...')

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'ADMIN_CLUB' } })

    expect(await screen.findByText('2 usuarios encontrados')).toBeInTheDocument()

    inicial.resolve([usuarios[0]])
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(screen.getByText('2 usuarios encontrados')).toBeInTheDocument()
    expect(screen.queryByText('1 usuario')).not.toBeInTheDocument()
  })

  it('ignora respuestas obsoletas cuando se cambia de filtro', async () => {
    const primera = deferred<UsuarioResumen[]>()
    const segunda = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockReturnValueOnce(primera.promise)
      .mockReturnValueOnce(segunda.promise)

    renderLista()
    expect(await screen.findByText('admin-club')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'TESORERO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(3))

    segunda.resolve([usuarios[1]])
    expect(await screen.findByText('delegado')).toBeInTheDocument()

    primera.resolve([usuarios[0]])
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(screen.queryByText('admin-club')).not.toBeInTheDocument()
    expect(screen.getByText('delegado')).toBeInTheDocument()
    expect(screen.getByText('1 de 2 usuarios')).toBeInTheDocument()
  })

  it('ignora errores de consultas obsoletas', async () => {
    const primera = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockReturnValueOnce(primera.promise)
      .mockResolvedValueOnce([usuarios[1]])

    renderLista()
    expect(await screen.findByText('admin-club')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'TESORERO' } })
    expect(await screen.findByText('delegado')).toBeInTheDocument()

    primera.reject(new Error('Fallo obsoleto'))
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('delegado')).toBeInTheDocument()
  })

  it('mantiene la tabla visible con aria-busy durante una actualizacion', async () => {
    const actualizacion = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockReturnValueOnce(actualizacion.promise)

    renderLista()
    expect(await screen.findByText('admin-club')).toBeInTheDocument()
    expect(screen.getByText('2 usuarios')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Listado de usuarios' })).not.toHaveAttribute(
      'aria-busy',
    )

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    expect(screen.getByText('admin-club')).toBeInTheDocument()
    expect(screen.getByText('delegado')).toBeInTheDocument()
    expect(screen.getByText('2 usuarios')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Listado de usuarios' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Actualizando usuarios...')
    expect(screen.queryByText('Cargando usuarios...')).not.toBeInTheDocument()

    actualizacion.resolve([usuarios[1]])

    expect(await screen.findByText('1 de 2 usuarios')).toBeInTheDocument()
    expect(screen.queryByText('admin-club')).not.toBeInTheDocument()
    expect(screen.getByText('delegado')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Listado de usuarios' })).not.toHaveAttribute(
      'aria-busy',
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('muestra error con alerta, oculta filas viejas y reintenta con los criterios aplicados', async () => {
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockRejectedValueOnce(
        new ApiError({
          status: 502,
          code: 'bff_502',
          description: 'Bad Gateway',
          message: 'El servicio de usuarios no responde',
        }),
      )
      .mockResolvedValueOnce([usuarios[1]])

    renderLista()
    expect(await screen.findByText('admin-club')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El servicio de usuarios no responde',
    )
    expect(screen.queryByText('admin-club')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('delegado')).toBeInTheDocument()
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(3)
    expect(fetchUsuariosMock).toHaveBeenLastCalledWith({ rol: 'DELEGADO' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('1 de 2 usuarios')).toBeInTheDocument()
  })

  it('muestra el error del envelope en la carga inicial y permite reintentar', async () => {
    const user = userEvent.setup()
    fetchUsuariosMock
      .mockRejectedValueOnce(
        new ApiError({
          status: 502,
          code: 'bff_502',
          description: 'Bad Gateway',
          message: 'El servicio de usuarios no responde',
        }),
      )
      .mockResolvedValueOnce(usuarios)

    renderLista()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El servicio de usuarios no responde',
    )
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('admin-club')).toBeInTheDocument()
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(2)
  })

  it('muestra vacio claro cuando no hay usuarios registrados', async () => {
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()

    expect(await screen.findByText('Todavía no hay usuarios registrados.')).toBeInTheDocument()
    expect(screen.getByText('0 usuarios')).toBeInTheDocument()
  })

  it('muestra vacio claro cuando los filtros no tienen coincidencias', async () => {
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockResolvedValueOnce([])
    renderLista()
    expect(await screen.findByText('2 usuarios')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'ENTRENADOR' } })

    expect(
      await screen.findByText('No hay usuarios que coincidan con los filtros seleccionados.'),
    ).toBeInTheDocument()
    expect(screen.getByText('0 de 2 usuarios')).toBeInTheDocument()
  })

  it('navega al alta desde Nuevo usuario', async () => {
    const user = userEvent.setup()
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))

    expect(await screen.findByRole('heading', { name: 'Alta de usuario' })).toBeInTheDocument()
  })
})
