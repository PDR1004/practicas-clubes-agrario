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
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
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
    nombreLiga: 'Liga de Desarrollo',
    nombreClub: null,
  },
]

const etiquetasRoles: Array<[string, string]> = [
  ['SUPERADMIN', 'Superadmin'],
  ['ADMIN_CLUB', 'Admin de Club'],
  ['TESORERO', 'Tesorero'],
  ['DELEGADO', 'Delegado'],
  ['ENTRENADOR', 'Entrenador'],
]

const usuariosRoles: UsuarioResumen[] = etiquetasRoles.map(([rol], index) => ({
  ...usuarios[0],
  idUsuario: 10 + index,
  username: `user-${rol.toLowerCase()}`,
  email: `user${index}@clubes.local`,
  nombre: `Nombre${index}`,
  apellido: `Apellido${index}`,
  rolVigente: rol,
}))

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
    expect(screen.queryByRole('heading', { name: 'Filtros' })).not.toBeInTheDocument()

    pendiente.resolve(usuarios)

    await screen.findByRole('table')
    const tabla = screen.getByRole('table')
    const tarjetas = screen.getByRole('list', { name: /tarjetas/i })

    expect(within(tabla).queryByRole('columnheader', { name: 'Username' })).not.toBeInTheDocument()
    expect(within(tabla).queryByText('admin-club')).not.toBeInTheDocument()
    expect(within(tabla).getByText('Administrador Club')).toBeInTheDocument()
    expect(within(tabla).getByText('delegado@clubes.local')).toBeInTheDocument()
    expect(within(tabla).getByText('Admin de Club')).toBeInTheDocument()
    expect(within(tabla).getByText('Delegado')).toBeInTheDocument()
    expect(within(tabla).getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(within(tabla).getByText('Liga de Desarrollo')).toBeInTheDocument()
    expect(within(tabla).getByText('Inactivo')).toBeInTheDocument()
    expect(within(tabla).queryByText('Club (1)')).not.toBeInTheDocument()
    expect(within(tabla).queryByText('Liga (4)')).not.toBeInTheDocument()
    expect(within(tabla).queryByText('ADMIN_CLUB')).not.toBeInTheDocument()
    expect(screen.queryByText('Club (1)')).not.toBeInTheDocument()
    expect(screen.queryByText('Liga (4)')).not.toBeInTheDocument()

    const encabezadoDetalle = within(tabla).getByRole('columnheader', { name: 'Detalle' })
    expect(encabezadoDetalle.className).toMatch(/detailHeader/)
    const enlacesTabla = within(tabla).getAllByRole('link', { name: 'Ver' })
    expect(enlacesTabla).toHaveLength(2)
    expect(enlacesTabla[0]).toHaveAttribute('href', '/usuarios/3')
    expect(enlacesTabla[0]).toHaveTextContent('Ver')
    expect(enlacesTabla[0]).not.toHaveTextContent('detalle')
    expect(enlacesTabla[0].className).toMatch(/detailLink/)
    expect(within(tabla).queryByRole('link', { name: /Ver detalle/ })).not.toBeInTheDocument()

    expect(within(tarjetas).getByText('Administrador Club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('@admin-club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Admin de Club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Activo')).toBeInTheDocument()
    const enlacesTarjetas = within(tarjetas).getAllByRole('link', { name: /Ver detalle/ })
    expect(enlacesTarjetas[0]).toHaveTextContent('Ver detalle →')

    expect(screen.getByText('2 usuarios')).toBeInTheDocument()
  })

  it('renderiza tarjetas moviles con datos, badges y link accesible', async () => {
    fetchUsuariosMock.mockResolvedValue([usuarios[0]])
    renderLista()

    const tarjetas = await screen.findByRole('list', { name: /tarjetas/i })

    expect(within(tarjetas).getByText('Administrador Club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('@admin-club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('admin-club@clubes.local')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Admin de Club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Activo')).toBeInTheDocument()

    const enlace = within(tarjetas).getByRole('link', { name: /Ver detalle/ })
    expect(enlace).toHaveAttribute('href', '/usuarios/3')
    expect(enlace).toHaveTextContent('Ver detalle →')
  })

  it('mapea los cinco roles a etiquetas legibles en tabla y tarjetas', async () => {
    fetchUsuariosMock.mockResolvedValue(usuariosRoles)
    renderLista()

    await screen.findByRole('table')
    const tabla = screen.getByRole('table')
    const tarjetas = screen.getByRole('list', { name: /tarjetas/i })

    etiquetasRoles.forEach(([valorTecnico, etiqueta]) => {
      expect(within(tabla).getByText(etiqueta)).toBeInTheDocument()
      expect(within(tarjetas).getByText(etiqueta)).toBeInTheDocument()
      expect(within(tabla).queryByText(valorTecnico)).not.toBeInTheDocument()
      expect(within(tarjetas).queryByText(valorTecnico)).not.toBeInTheDocument()
    })
  })

  it('usa fallback de institucion y rol sin exponer IDs internos', async () => {
    fetchUsuariosMock.mockResolvedValue([
      { ...usuarios[0], nombreClub: null },
      { ...usuarios[1], nombreLiga: null },
      {
        ...usuarios[0],
        idUsuario: 9,
        username: 'sin-alcance',
        nombre: 'Solo',
        apellido: 'Nombre',
        rolVigente: null,
        idLiga: null,
        idClub: null,
        nombreLiga: null,
        nombreClub: null,
      },
    ])
    renderLista()

    await screen.findByRole('table')
    const tabla = screen.getByRole('table')
    const tarjetas = screen.getByRole('list', { name: /tarjetas/i })

    expect(within(tabla).getByText('Club')).toBeInTheDocument()
    expect(within(tabla).getByText('Liga')).toBeInTheDocument()
    expect(within(tabla).getByText('Sin alcance')).toBeInTheDocument()
    expect(within(tabla).getByText('Sin rol vigente')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Club')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Liga')).toBeInTheDocument()
    expect(within(tarjetas).getByText('Sin rol vigente')).toBeInTheDocument()
    expect(screen.queryByText('Club (1)')).not.toBeInTheDocument()
    expect(screen.queryByText('Liga (4)')).not.toBeInTheDocument()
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
    expect(within(screen.getByRole('table')).getByText('Administrador Club')).toBeInTheDocument()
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

  it('Limpiar filtros aparece solo con criterios y al limpiar cancela debounce, restablece campos y consulta una sola vez', async () => {
    vi.useFakeTimers()
    fetchUsuariosMock.mockResolvedValue(usuarios)
    renderLista()
    await flush()
    fetchUsuariosMock.mockClear()

    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'TESORERO' } })
    await flush()
    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toBeInTheDocument()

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
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument()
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
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument()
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
    expect(within(screen.getByRole('table')).getByText('Ana Pérez')).toBeInTheDocument()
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
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'TESORERO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(3))

    segunda.resolve([usuarios[1]])
    expect(await screen.findByText('Ana Pérez', { selector: 'td' })).toBeInTheDocument()

    primera.resolve([usuarios[0]])
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(screen.queryByText('Administrador Club')).not.toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getByText('1 de 2 usuarios')).toBeInTheDocument()
  })

  it('ignora errores de consultas obsoletas', async () => {
    const primera = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockReturnValueOnce(primera.promise)
      .mockResolvedValueOnce([usuarios[1]])

    renderLista()
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'TESORERO' } })
    expect(await screen.findByText('Ana Pérez', { selector: 'td' })).toBeInTheDocument()

    primera.reject(new Error('Fallo obsoleto'))
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Ana Pérez')).toBeInTheDocument()
  })

  it('mantiene la tabla visible con aria-busy durante una actualizacion', async () => {
    const actualizacion = deferred<UsuarioResumen[]>()
    fetchUsuariosMock
      .mockResolvedValueOnce(usuarios)
      .mockReturnValueOnce(actualizacion.promise)

    renderLista()
    await screen.findByRole('table')
    expect(screen.getByText('2 usuarios')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Listado de usuarios' })).not.toHaveAttribute(
      'aria-busy',
    )

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    await waitFor(() => expect(fetchUsuariosMock).toHaveBeenCalledTimes(2))

    expect(within(screen.getByRole('table')).getByText('Administrador Club')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getByText('2 usuarios')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Listado de usuarios' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Actualizando usuarios...')
    expect(screen.queryByText('Cargando usuarios...')).not.toBeInTheDocument()

    actualizacion.resolve([usuarios[1]])

    expect(await screen.findByText('1 de 2 usuarios')).toBeInTheDocument()
    expect(screen.queryByText('Administrador Club')).not.toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Ana Pérez')).toBeInTheDocument()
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
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El servicio de usuarios no responde',
    )
    expect(screen.queryByText('Administrador Club')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: /tarjetas/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Ana Pérez', { selector: 'td' })).toBeInTheDocument()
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

    await screen.findByRole('table')
    expect(fetchUsuariosMock).toHaveBeenCalledTimes(2)
  })

  it('muestra vacio claro cuando no hay usuarios registrados', async () => {
    fetchUsuariosMock.mockResolvedValue([])
    renderLista()

    expect(await screen.findByText('Todavía no hay usuarios registrados.')).toBeInTheDocument()
    expect(screen.getByText('0 usuarios')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: /tarjetas/i })).not.toBeInTheDocument()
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
