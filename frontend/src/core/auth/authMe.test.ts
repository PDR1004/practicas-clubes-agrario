import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/client.ts', () => ({
  baseApi: { get: vi.fn(), patch: vi.fn() },
}))

import { baseApi } from '../api/client.ts'
import {
  actualizarPerfil,
  describirInstitucion,
  fetchAuthMe,
  type ActualizarPerfilPayload,
  type AuthMeResponse,
} from './authMe.ts'

const getMock = baseApi.get as unknown as ReturnType<typeof vi.fn>
const patchMock = baseApi.patch as unknown as ReturnType<typeof vi.fn>

describe('fetchAuthMe', () => {
  const user: AuthMeResponse = {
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
  }

  beforeEach(() => {
    getMock.mockReset()
    patchMock.mockReset()
  })

  it('pide GET /auth/me sobre la base publica /api', async () => {
    getMock.mockResolvedValue({ data: user })

    await expect(fetchAuthMe()).resolves.toEqual(user)
    expect(getMock).toHaveBeenCalledWith('/auth/me')
  })

  it('actualiza el perfil propio con PATCH /auth/me y devuelve el usuario actualizado', async () => {
    const payload: ActualizarPerfilPayload = {
      nombre: 'Administrador',
      apellido: 'Club',
      email: 'admin-club@clubes.local',
      telefono: '',
    }
    const actualizado: AuthMeResponse = { ...user, telefono: null }
    patchMock.mockResolvedValue({ data: actualizado })

    await expect(actualizarPerfil(payload)).resolves.toEqual(actualizado)
    expect(patchMock).toHaveBeenCalledWith('/auth/me', payload)
  })
})

describe('describirInstitucion', () => {
  it('muestra el nombre de la liga cuando el alcance es de liga', () => {
    expect(
      describirInstitucion({
        idLiga: 4,
        idClub: null,
        nombreLiga: '  Liga de Desarrollo  ',
        nombreClub: null,
      }),
    ).toBe('Liga de Desarrollo')
  })

  it('usa el fallback Liga si falta el nombre y nunca expone el ID', () => {
    const texto = describirInstitucion({
      idLiga: 4,
      idClub: null,
      nombreLiga: null,
      nombreClub: null,
    })

    expect(texto).toBe('Liga')
    expect(texto).not.toContain('4')
  })

  it('muestra el nombre del club cuando el alcance es de club', () => {
    expect(
      describirInstitucion({
        idLiga: null,
        idClub: 1,
        nombreLiga: null,
        nombreClub: 'Club Agrario Rocamora',
      }),
    ).toBe('Club Agrario Rocamora')
  })

  it('usa el fallback Club si falta el nombre y nunca expone el ID', () => {
    const texto = describirInstitucion({
      idLiga: null,
      idClub: 7,
      nombreLiga: null,
      nombreClub: '   ',
    })

    expect(texto).toBe('Club')
    expect(texto).not.toContain('7')
  })

  it('devuelve Sin alcance cuando no hay liga ni club', () => {
    expect(
      describirInstitucion({ idLiga: null, idClub: null, nombreLiga: null, nombreClub: null }),
    ).toBe('Sin alcance')
  })
})
