import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../core/api/client.ts', () => ({
  baseApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
  },
}))

import { baseApi } from '../../core/api/client.ts'
import {
  actualizarUsuario,
  asignarCategoriasUsuario,
  cambiarRolUsuario,
  crearUsuario,
  fetchCategoriasUsuario,
  fetchUsuario,
  fetchUsuarios,
} from './usuariosApi.ts'
import type {
  CategoriasUsuario,
  CrearUsuarioPayload,
  UsuarioDetalle,
  UsuarioResumen,
} from './types.ts'

const getMock = baseApi.get as unknown as ReturnType<typeof vi.fn>
const postMock = baseApi.post as unknown as ReturnType<typeof vi.fn>
const patchMock = baseApi.patch as unknown as ReturnType<typeof vi.fn>
const putMock = baseApi.put as unknown as ReturnType<typeof vi.fn>

const resumen: UsuarioResumen = {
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
}

const detalle: UsuarioDetalle = {
  ...resumen,
  historialRoles: [{ rol: 'DELEGADO', fechaInicio: '2025-02-01', fechaFin: null }],
  categorias: [
    {
      idClubTemporadaCategoria: 7,
      idTemporada: 2,
      anioTemporada: 2026,
      temporadaActiva: true,
      idCategoria: 3,
      categoria: 'Primera',
      activa: true,
      rolEnCategoria: 'DELEGADO',
    },
  ],
}

const categorias: CategoriasUsuario = {
  idUsuario: 5,
  rolVigente: 'DELEGADO',
  asignadas: detalle.categorias,
  disponibles: [
    {
      idClubTemporadaCategoria: 7,
      idTemporada: 2,
      anioTemporada: 2026,
      temporadaActiva: true,
      idCategoria: 3,
      categoria: 'Primera',
      activa: true,
    },
    {
      idClubTemporadaCategoria: 8,
      idTemporada: 2,
      anioTemporada: 2026,
      temporadaActiva: true,
      idCategoria: 4,
      categoria: 'Reserva',
      activa: true,
    },
  ],
}

describe('usuariosApi', () => {
  beforeEach(() => {
    getMock.mockReset()
    postMock.mockReset()
    patchMock.mockReset()
    putMock.mockReset()
  })

  it('lista usuarios sin filtros y omite parametros vacios', async () => {
    getMock.mockResolvedValue({ data: [resumen] })

    await expect(fetchUsuarios()).resolves.toEqual([resumen])
    expect(getMock).toHaveBeenCalledWith('/usuarios', { params: {} })

    getMock.mockClear()
    await fetchUsuarios({ rol: '', q: '   ' })
    expect(getMock).toHaveBeenCalledWith('/usuarios', { params: {} })
  })

  it('envia filtros de rol, activo booleano y q recortado', async () => {
    getMock.mockResolvedValue({ data: [] })

    await fetchUsuarios({ rol: 'DELEGADO', activo: false, q: '  ana  ' })

    expect(getMock).toHaveBeenCalledWith('/usuarios', {
      params: { rol: 'DELEGADO', activo: false, q: 'ana' },
    })
  })

  it('crea un usuario con POST /usuarios', async () => {
    const payload: CrearUsuarioPayload = {
      username: 'nuevo',
      email: 'nuevo@clubes.local',
      nombre: 'Nuevo',
      apellido: 'Usuario',
      telefono: '3415550000',
      passwordInicial: 'secreta123',
      rol: 'DELEGADO',
      idClub: 1,
    }
    postMock.mockResolvedValue({ status: 201, data: detalle })

    await expect(crearUsuario(payload)).resolves.toEqual(detalle)
    expect(postMock).toHaveBeenCalledWith('/usuarios', payload)
  })

  it('obtiene el detalle por id', async () => {
    getMock.mockResolvedValue({ data: detalle })

    await expect(fetchUsuario(5)).resolves.toEqual(detalle)
    expect(getMock).toHaveBeenCalledWith('/usuarios/5')
  })

  it('actualiza parcialmente con PATCH /usuarios/{id}', async () => {
    patchMock.mockResolvedValue({ data: detalle })

    await expect(actualizarUsuario(5, { telefono: '' })).resolves.toEqual(detalle)
    expect(patchMock).toHaveBeenCalledWith('/usuarios/5', { telefono: '' })
  })

  it('cambia el rol con PATCH /usuarios/{id}/rol', async () => {
    patchMock.mockResolvedValue({ data: detalle })

    await expect(cambiarRolUsuario(5, 'ENTRENADOR')).resolves.toEqual(detalle)
    expect(patchMock).toHaveBeenCalledWith('/usuarios/5/rol', { rol: 'ENTRENADOR' })
  })

  it('obtiene las categorias del usuario', async () => {
    getMock.mockResolvedValue({ data: categorias })

    await expect(fetchCategoriasUsuario(5)).resolves.toEqual(categorias)
    expect(getMock).toHaveBeenCalledWith('/usuarios/5/categorias')
  })

  it('asigna categorias con PUT y omite rolEnCategoria', async () => {
    putMock.mockResolvedValue({ data: categorias })

    await expect(asignarCategoriasUsuario(5, [7, 8])).resolves.toEqual(categorias)
    expect(putMock).toHaveBeenCalledWith('/usuarios/5/categorias', {
      categorias: [
        { idClubTemporadaCategoria: 7 },
        { idClubTemporadaCategoria: 8 },
      ],
    })

    putMock.mockClear()
    await asignarCategoriasUsuario(5, [])
    expect(putMock).toHaveBeenCalledWith('/usuarios/5/categorias', { categorias: [] })
  })
})
