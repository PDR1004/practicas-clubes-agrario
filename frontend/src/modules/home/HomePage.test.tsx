import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'

const mocks = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../../core/auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mocks.user,
}))

import { HomePage } from './HomePage.tsx'

function makeUser(overrides: Partial<AuthMeResponse>): AuthMeResponse {
  return {
    idUsuario: 1,
    username: 'admin',
    nombre: 'Super',
    apellido: 'Admin',
    email: 'admin@clubes.local',
    rol: 'SUPERADMIN',
    idLiga: 4,
    idClub: null,
    activo: true,
    ...overrides,
  }
}

describe('HomePage', () => {
  it('muestra nombre, username, rol vigente y alcance de liga', () => {
    mocks.user = makeUser({})
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Super Admin (admin)')).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: SUPERADMIN')).toBeInTheDocument()
    expect(screen.getByText('Alcance: Liga (4)')).toBeInTheDocument()
  })

  it('muestra el alcance de club', () => {
    mocks.user = makeUser({
      idUsuario: 3,
      username: 'tesorero',
      nombre: 'Tesorero',
      apellido: 'Desarrollo',
      rol: 'TESORERO',
      idLiga: null,
      idClub: 7,
    })
    render(<HomePage />)

    expect(screen.getByText('Tesorero Desarrollo (tesorero)')).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: TESORERO')).toBeInTheDocument()
    expect(screen.getByText('Alcance: Club (7)')).toBeInTheDocument()
  })

  it('sin rol vigente ni alcance muestra los textos por defecto', () => {
    mocks.user = makeUser({ rol: null, idLiga: null, idClub: null })
    render(<HomePage />)

    expect(screen.getByText('Rol vigente: Sin rol vigente')).toBeInTheDocument()
    expect(screen.getByText('Alcance: Sin alcance')).toBeInTheDocument()
  })
})
