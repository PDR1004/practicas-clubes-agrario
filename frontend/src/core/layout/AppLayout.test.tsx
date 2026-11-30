import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockAuth = vi.hoisted(() => ({
  authenticated: true,
  roles: ['TESORERO'] as string[],
  hasRole: () => true,
  logout: vi.fn(),
}))

vi.mock('../auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

import { AppLayout } from './AppLayout.tsx'

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<p>contenido del hijo</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  beforeEach(() => {
    mockAuth.roles = ['TESORERO']
    mockAuth.logout.mockReset()
  })

  it('muestra el nombre del sistema y renderiza el outlet', () => {
    renderLayout()

    expect(screen.getByText('Clubes Agrario')).toBeInTheDocument()
    expect(screen.getByText('contenido del hijo')).toBeInTheDocument()
  })

  it('arma la navegacion con las secciones que corresponden a la rol', () => {
    renderLayout()

    const nav = screen.getByRole('navigation', { name: 'Secciones' })
    expect(nav).toHaveTextContent('Inicio')
    expect(nav).toHaveTextContent('Padron')
    expect(nav).toHaveTextContent('Cuotas')
    expect(nav).not.toHaveTextContent('Fichajes')
    expect(nav).not.toHaveTextContent('Partidos')
    expect(nav).not.toHaveTextContent('Usuarios')
  })

  it('un ADMIN_CLUB ve las secciones de gestion de usuarios', () => {
    mockAuth.roles = ['ADMIN_CLUB']

    renderLayout()

    const nav = screen.getByRole('navigation', { name: 'Secciones' })
    expect(nav).toHaveTextContent('Usuarios')
    expect(nav).toHaveTextContent('Fichajes')
  })

  it('el boton Salir dispara el logout', async () => {
    renderLayout()

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }))

    expect(mockAuth.logout).toHaveBeenCalledOnce()
  })
})
