import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../auth/authMe.ts'

const mockUser = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => {
    if (!mockUser.user) {
      throw new Error('useCurrentUser debe usarse dentro de CurrentUserGate')
    }
    return mockUser.user
  },
}))

import type { Role } from '../models/role.ts'
import { RoleRoute } from './RoleRoute.tsx'

function makeUser(rol: string | null): AuthMeResponse {
  return {
    idUsuario: 3,
    username: 'actor',
    nombre: 'Actor',
    apellido: 'Prueba',
    email: 'actor@clubes.local',
    rol,
    idLiga: null,
    idClub: 1,
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
    activo: true,
  }
}

function renderAt(allowedRoles: readonly Role[]) {
  return render(
    <MemoryRouter initialEntries={['/privado']}>
      <Routes>
        <Route
          path="/privado"
          element={
            <RoleRoute allowedRoles={allowedRoles}>
              <p>contenido permitido</p>
            </RoleRoute>
          }
        />
        <Route path="/unauthorized" element={<p>sin autorizacion</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RoleRoute', () => {
  beforeEach(() => {
    mockUser.user = makeUser('ADMIN_CLUB')
  })

  it('permite el acceso cuando el rol vigente esta permitido', () => {
    renderAt(['SUPERADMIN', 'ADMIN_CLUB'])

    expect(screen.getByText('contenido permitido')).toBeInTheDocument()
    expect(screen.queryByText('sin autorizacion')).not.toBeInTheDocument()
  })

  it('redirige a /unauthorized cuando el rol vigente no esta permitido', () => {
    mockUser.user = makeUser('DELEGADO')

    renderAt(['SUPERADMIN', 'ADMIN_CLUB'])

    expect(screen.getByText('sin autorizacion')).toBeInTheDocument()
    expect(screen.queryByText('contenido permitido')).not.toBeInTheDocument()
  })

  it('redirige a /unauthorized cuando no hay rol vigente', () => {
    mockUser.user = makeUser(null)

    renderAt(['ADMIN_CLUB'])

    expect(screen.getByText('sin autorizacion')).toBeInTheDocument()
    expect(screen.queryByText('contenido permitido')).not.toBeInTheDocument()
  })

  it('redirige a /unauthorized ante un rol desconocido', () => {
    mockUser.user = makeUser('ROL_DESCONOCIDO')

    renderAt(['ADMIN_CLUB'])

    expect(screen.getByText('sin autorizacion')).toBeInTheDocument()
    expect(screen.queryByText('contenido permitido')).not.toBeInTheDocument()
  })
})
