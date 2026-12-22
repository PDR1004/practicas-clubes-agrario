import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchAuthMe: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('./authMe.ts', () => ({
  fetchAuthMe: mocks.fetchAuthMe,
}))

vi.mock('./AuthContext.tsx', () => ({
  useAuth: () => ({
    authenticated: true,
    roles: ['ADMIN_CLUB'],
    hasRole: () => true,
    logout: mocks.logout,
  }),
}))

import { ApiError } from '../models/api-error.ts'
import type { AuthMeResponse } from './authMe.ts'
import { CurrentUserGate, useCurrentUser } from './CurrentUserGate.tsx'

const usuarioClub: AuthMeResponse = {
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

function Hijo() {
  const user = useCurrentUser()
  return <p>Hola {user.username}</p>
}

describe('CurrentUserGate', () => {
  beforeEach(() => {
    mocks.fetchAuthMe.mockReset()
    mocks.logout.mockReset()
  })

  it('muestra el contenido cuando /auth/me responde 200', async () => {
    mocks.fetchAuthMe.mockResolvedValue(usuarioClub)

    render(
      <CurrentUserGate>
        <Hijo />
      </CurrentUserGate>,
    )

    expect(screen.getByText('Verificando sesion...')).toBeInTheDocument()
    expect(await screen.findByText('Hola admin-club')).toBeInTheDocument()
  })

  it('con 403 muestra acceso denegado, sin el contenido protegido', async () => {
    mocks.fetchAuthMe.mockRejectedValue(
      new ApiError({
        status: 403,
        code: 'bff_403',
        description: 'Forbidden',
        message: 'El usuario se encuentra inactivo',
      }),
    )

    render(
      <CurrentUserGate>
        <Hijo />
      </CurrentUserGate>,
    )

    expect(await screen.findByRole('heading', { name: 'Acceso denegado' })).toBeInTheDocument()
    expect(screen.getByText('El usuario se encuentra inactivo')).toBeInTheDocument()
    expect(screen.queryByText('Hola admin-club')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }))
    expect(mocks.logout).toHaveBeenCalledOnce()
  })

  it('ante un error de red o 5xx muestra el error y permite reintentar sin desloguear', async () => {
    const error = new ApiError({
      status: 502,
      code: 'bff_502',
      description: 'Bad Gateway',
      message: 'El servicio interno no se encuentra disponible',
    })
    mocks.fetchAuthMe.mockRejectedValueOnce(error).mockResolvedValueOnce(usuarioClub)

    render(
      <CurrentUserGate>
        <Hijo />
      </CurrentUserGate>,
    )

    expect(await screen.findByRole('heading', { name: 'No se pudo verificar la sesion' })).toBeInTheDocument()
    expect(screen.getByText('El servicio interno no se encuentra disponible')).toBeInTheDocument()
    expect(mocks.logout).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Hola admin-club')).toBeInTheDocument()
    expect(mocks.fetchAuthMe).toHaveBeenCalledTimes(2)
  })
})
