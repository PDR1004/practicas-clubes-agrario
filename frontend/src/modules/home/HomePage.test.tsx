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
    nombreLiga: 'Liga de Desarrollo',
    nombreClub: null,
    activo: true,
    ...overrides,
  }
}

describe('HomePage', () => {
  it('muestra nombre, username, rol vigente e institucion de liga', () => {
    mocks.user = makeUser({})
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Super Admin (admin)')).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: Superadmin')).toBeInTheDocument()
    expect(screen.getByText('Institución: Liga de Desarrollo')).toBeInTheDocument()
    expect(screen.queryByText(/Liga \(4\)/)).not.toBeInTheDocument()
  })

  it('muestra el rol y el nombre del club', () => {
    mocks.user = makeUser({
      idUsuario: 3,
      username: 'tesorero',
      nombre: 'Tesorero',
      apellido: 'Desarrollo',
      rol: 'TESORERO',
      idLiga: null,
      idClub: 7,
      nombreLiga: null,
      nombreClub: 'Club Agrario Rocamora',
    })
    render(<HomePage />)

    expect(screen.getByText('Tesorero Desarrollo (tesorero)')).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: Tesorero')).toBeInTheDocument()
    expect(screen.getByText('Institución: Club Agrario Rocamora')).toBeInTheDocument()
    expect(screen.queryByText('Club (7)')).not.toBeInTheDocument()
  })

  it('sin rol vigente ni alcance muestra los textos por defecto', () => {
    mocks.user = makeUser({
      rol: null,
      idLiga: null,
      idClub: null,
      nombreLiga: null,
      nombreClub: null,
    })
    render(<HomePage />)

    expect(screen.getByText('Rol vigente: Sin rol vigente')).toBeInTheDocument()
    expect(screen.getByText('Institución: Sin alcance')).toBeInTheDocument()
  })

  it('usa fallbacks institucionales cuando faltan los nombres', () => {
    mocks.user = makeUser({ nombreLiga: '  ', nombreClub: null })
    const liga = render(<HomePage />)

    expect(screen.getByText('Institución: Liga')).toBeInTheDocument()
    liga.unmount()

    mocks.user = makeUser({
      rol: 'ADMIN_CLUB',
      idLiga: null,
      idClub: 1,
      nombreLiga: null,
      nombreClub: null,
    })
    render(<HomePage />)

    expect(screen.getByText('Institución: Club')).toBeInTheDocument()
  })
})
