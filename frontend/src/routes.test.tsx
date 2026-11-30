import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockAuth = vi.hoisted(() => ({
  authenticated: true,
  roles: ['ADMIN_CLUB'] as string[],
  hasRole: () => true,
  logout: vi.fn(),
}))

vi.mock('./core/auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

import { AppRoutes } from './routes.tsx'
import type { Role } from './core/models/role.ts'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('AppRoutes', () => {
  beforeEach(() => {
    mockAuth.authenticated = true
    mockAuth.roles = ['ADMIN_CLUB']
  })

  it('la raiz muestra el inicio', () => {
    renderAt('/')

    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
  })

  it('una ruta inexistente redirige al inicio', () => {
    renderAt('/esto-no-existe')

    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
  })

  it('una seccion sin permiso redirige a /unauthorized', () => {
    mockAuth.roles = ['DELEGADO'] satisfies Role[]
    renderAt('/usuarios')

    expect(screen.getByRole('heading', { name: 'Sin autorizacion' })).toBeInTheDocument()
  })

  it('una seccion permitida renderiza su modulo', () => {
    mockAuth.roles = ['ADMIN_CLUB']
    renderAt('/usuarios')

    expect(screen.getByRole('heading', { name: 'Usuarios' })).toBeInTheDocument()
    expect(screen.getByText('Modulo en construccion.')).toBeInTheDocument()
  })
})
