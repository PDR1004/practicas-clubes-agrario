import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../core/models/api-error.ts'

vi.mock('./usuariosApi.ts', () => ({
  fetchUsuarios: vi.fn(),
}))

import { fetchUsuarios } from './usuariosApi.ts'
import { UsuariosListPage } from './UsuariosListPage.tsx'
import type { UsuarioResumen } from './types.ts'

const fetchUsuariosMock = fetchUsuarios as unknown as ReturnType<typeof vi.fn>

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

describe('UsuariosListPage', () => {
  beforeEach(() => {
    fetchUsuariosMock.mockReset()
  })

  it('muestra el estado de carga y luego el listado con los datos', async () => {
    const pendiente = deferred<UsuarioResumen[]>()
    fetchUsuariosMock.mockReturnValue(pendiente.promise)

    renderLista()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando usuarios...')
    expect(screen.getByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()

    pendiente.resolve(usuarios)

    expect(await screen.findByText('admin-club')).toBeInTheDocument()
    expect(screen.getByText('Administrador Club')).toBeInTheDocument()
    expect(screen.getByText('delegado@clubes.local')).toBeInTheDocument()
    expect(screen.getByText('Club (1)')).toBeInTheDocument()
    expect(screen.getByText('Liga (4)')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Ver detalle' })[0]).toHaveAttribute(
      'href',
      '/usuarios/3',
    )
  })

  it('envia los filtros aplicados y omite los vacios', async () => {
    const user = userEvent.setup()
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()

    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledWith({}))

    await user.selectOptions(screen.getByLabelText('Rol'), 'DELEGADO')
    await user.selectOptions(screen.getByLabelText('Estado'), 'true')
    await user.type(screen.getByLabelText('Buscar'), '  ana  ')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))

    await waitFor(() =>
      expect(fetchUsuariosMock).toHaveBeenLastCalledWith({
        rol: 'DELEGADO',
        activo: true,
        q: 'ana',
      }),
    )
  })

  it('limpiar restablece filtros y vuelve a consultar sin parametros', async () => {
    const user = userEvent.setup()
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(1))

    await user.selectOptions(screen.getByLabelText('Rol'), 'TESORERO')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))
    await waitFor(() =>
      expect(fetchUsuariosMock).toHaveBeenLastCalledWith({ rol: 'TESORERO' }),
    )

    await user.click(screen.getByRole('button', { name: 'Limpiar' }))

    expect(screen.getByLabelText('Rol')).toHaveValue('')
    expect(screen.getByLabelText('Estado')).toHaveValue('')
    expect(screen.getByLabelText('Buscar')).toHaveValue('')
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenLastCalledWith({}))
  })

  it('muestra vacio claro cuando no hay resultados', async () => {
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()

    expect(await screen.findByText('Todavía no hay usuarios registrados.')).toBeInTheDocument()
  })

  it('muestra el error del envelope y permite reintentar', async () => {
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

  it('ignora respuestas obsoletas cuando se cambia de filtro', async () => {
    const user = userEvent.setup()
    const primera = deferred<UsuarioResumen[]>()
    const segunda = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockResolvedValueOnce([])
      .mockReturnValueOnce(primera.promise)
      .mockReturnValueOnce(segunda.promise)

    renderLista()
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(1))

    await user.selectOptions(screen.getByLabelText('Rol'), 'DELEGADO')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    await user.selectOptions(screen.getByLabelText('Rol'), 'TESORERO')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(3))

    segunda.resolve([usuarios[1]])
    expect(await screen.findByText('delegado')).toBeInTheDocument()

    primera.resolve([usuarios[0]])
    await waitFor(() => expect(screen.queryByText('admin-club')).not.toBeInTheDocument())
    expect(screen.getByText('delegado')).toBeInTheDocument()
  })

  it('navega al alta desde Nuevo usuario', async () => {
    const user = userEvent.setup()
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }))

    expect(await screen.findByRole('heading', { name: 'Alta de usuario' })).toBeInTheDocument()
  })
})
