import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../../core/auth/authMe.ts'

const mockCurrentUser = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../../core/auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mockCurrentUser.user,
}))

import { PerfilPage } from './PerfilPage.tsx'

function makeUser(overrides: Partial<AuthMeResponse> = {}): AuthMeResponse {
  return {
    idUsuario: 3,
    username: 'admin-club',
    nombre: 'Administrador',
    apellido: 'Club',
    email: 'admin-club@clubes.local',
    telefono: '+54 341 555 0101',
    rol: 'ADMIN_CLUB',
    idLiga: null,
    idClub: 1,
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
    activo: true,
    ...overrides,
  }
}

function renderPerfil() {
  return render(
    <MemoryRouter initialEntries={['/perfil']}>
      <PerfilPage />
    </MemoryRouter>,
  )
}

describe('PerfilPage', () => {
  beforeEach(() => {
    mockCurrentUser.user = makeUser()
  })

  it('muestra breadcrumb Inicio > Perfil, titulo y subtitulo', () => {
    renderPerfil()

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    const inicio = within(breadcrumb).getByRole('link', { name: 'Inicio' })
    expect(inicio).toHaveAttribute('href', '/')
    expect(within(breadcrumb).getByText('Perfil')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Perfil' })).toBeInTheDocument()
    expect(
      screen.getByText('Visualizá y gestioná la información de tu cuenta.'),
    ).toBeInTheDocument()
  })

  it('muestra nombre, avatar, rol legible, institucion y boton Editar perfil', () => {
    renderPerfil()

    expect(screen.getByRole('heading', { level: 2, name: 'Administrador Club' })).toBeInTheDocument()
    expect(screen.getByText('Admin de Club')).toBeInTheDocument()
    expect(screen.getByText('Club Agrario Rocamora')).toBeInTheDocument()
    const avatar = screen.getByRole('img', { name: 'Avatar de Administrador Club' })
    expect(avatar).toHaveTextContent('AC')

    const editar = screen.getByRole('link', { name: 'Editar perfil' })
    expect(editar).toHaveAttribute('href', '/configuracion')
    expect(editar.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /compartir|share/i })).not.toBeInTheDocument()
  })

  it('muestra solo Email y Telefono en el pie de contacto', () => {
    renderPerfil()

    const tarjeta = screen.getByRole('article', { name: 'Información del perfil' })
    expect(within(tarjeta).getByText('Email')).toBeInTheDocument()
    expect(within(tarjeta).getByText('admin-club@clubes.local')).toBeInTheDocument()
    expect(within(tarjeta).getByText('Teléfono')).toBeInTheDocument()
    expect(within(tarjeta).getByText('+54 341 555 0101')).toBeInTheDocument()
    expect(within(tarjeta).queryByText('Username')).not.toBeInTheDocument()
  })

  it('usa fallbacks cuando faltan email y telefono o el rol', () => {
    mockCurrentUser.user = makeUser({
      nombre: null,
      apellido: null,
      username: 'ana.lopez',
      email: null,
      telefono: '   ',
      rol: null,
      nombreClub: null,
    })
    renderPerfil()

    expect(screen.getByRole('heading', { level: 2, name: 'ana.lopez' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Avatar de ana.lopez' })).toHaveTextContent('AL')
    expect(screen.getByText('Sin rol vigente')).toBeInTheDocument()
    expect(screen.getByText('Club')).toBeInTheDocument()
    expect(screen.getByText('Sin email registrado')).toBeInTheDocument()
    expect(screen.getByText('Sin teléfono registrado')).toBeInTheDocument()
  })

  it('usa Usuario como fallback final cuando no hay nombre ni username', () => {
    mockCurrentUser.user = makeUser({
      nombre: null,
      apellido: null,
      username: null,
      email: '   ',
    })
    renderPerfil()

    expect(screen.getByRole('heading', { level: 2, name: 'Usuario' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Avatar de Usuario' })).toBeInTheDocument()
    expect(screen.getByText('Sin email registrado')).toBeInTheDocument()
  })
})
