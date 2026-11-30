import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockAuth = vi.hoisted(() => ({
  authenticated: true,
  roles: [] as string[],
  hasRole: () => false,
  logout: () => {},
}))

vi.mock('../auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

import { ProtectedRoute } from './ProtectedRoute.tsx'
import type { Role } from '../models/role.ts'

function renderAt(allowedRoles?: readonly Role[]) {
  return render(
    <MemoryRouter initialEntries={['/privado']}>
      <Routes>
        <Route
          path="/privado"
          element={
            <ProtectedRoute allowedRoles={allowedRoles}>
              <p>contenido protegido</p>
            </ProtectedRoute>
          }
        />
        <Route path="/unauthorized" element={<p>sin autorizacion</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    mockAuth.authenticated = true
    mockAuth.roles = []
  })

  it('redirige a /unauthorized si no hay sesion', () => {
    mockAuth.authenticated = false

    renderAt()

    expect(screen.getByText('sin autorizacion')).toBeInTheDocument()
    expect(screen.queryByText('contenido protegido')).not.toBeInTheDocument()
  })

  it('deja pasar si hay sesion y la ruta no exige rol', () => {
    renderAt()

    expect(screen.getByText('contenido protegido')).toBeInTheDocument()
  })

  it('deja pasar si tiene uno de los roles permitidos', () => {
    mockAuth.roles = ['TESORERO', 'ADMIN_CLUB']

    renderAt(['ADMIN_CLUB'])

    expect(screen.getByText('contenido protegido')).toBeInTheDocument()
  })

  it('redirige a /unauthorized si no tiene ninguno de los roles permitidos', () => {
    mockAuth.roles = ['ENTRENADOR']

    renderAt(['SUPERADMIN', 'ADMIN_CLUB'])

    expect(screen.getByText('sin autorizacion')).toBeInTheDocument()
    expect(screen.queryByText('contenido protegido')).not.toBeInTheDocument()
  })
})
