import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/client.ts', () => ({
  baseApi: { get: vi.fn() },
}))

import { baseApi } from '../api/client.ts'
import { fetchAuthMe, type AuthMeResponse } from './authMe.ts'

const getMock = baseApi.get as unknown as ReturnType<typeof vi.fn>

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
    activo: true,
  }

  beforeEach(() => {
    getMock.mockReset()
  })

  it('pide GET /auth/me sobre la base publica /api', async () => {
    getMock.mockResolvedValue({ data: user })

    await expect(fetchAuthMe()).resolves.toEqual(user)
    expect(getMock).toHaveBeenCalledWith('/auth/me')
  })
})
