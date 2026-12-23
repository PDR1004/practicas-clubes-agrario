import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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

function makeClubUser(overrides: Partial<AuthMeResponse> = {}): AuthMeResponse {
  return makeUser({
    idUsuario: 3,
    username: 'admin-club',
    nombre: 'Administrador',
    apellido: 'Club',
    email: 'admin-club@clubes.local',
    rol: 'ADMIN_CLUB',
    idLiga: null,
    idClub: 7,
    nombreLiga: null,
    nombreClub: 'Club Agrario Rocamora',
    ...overrides,
  })
}

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('HomePage', () => {
  it('SUPERADMIN conserva la vista actual de Inicio de Liga', () => {
    mocks.user = makeUser({})
    renderHome()

    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Super Admin (admin)')).toBeInTheDocument()
    expect(screen.getByText('Rol vigente: Superadmin')).toBeInTheDocument()
    expect(screen.getByText('Institución: Liga de Desarrollo')).toBeInTheDocument()
    expect(screen.queryByText(/Liga \(4\)/)).not.toBeInTheDocument()
    expect(screen.queryByText('Ejemplo visual')).not.toBeInTheDocument()
    expect(screen.queryByText('Jugadores activos')).not.toBeInTheDocument()
  })

  it('ADMIN_CLUB muestra cabecera, período y las 4 tarjetas KPI de ejemplo', () => {
    mocks.user = makeClubUser()
    renderHome()

    expect(screen.getByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getByText('Resumen general de la institución')).toBeInTheDocument()
    expect(screen.getByText('Ejemplo visual')).toBeInTheDocument()
    expect(screen.getByText('Temporada 2026')).toBeInTheDocument()

    const periodo = screen.getByRole('button', { name: /Período: Esta temporada/ })
    expect(periodo).toHaveAttribute('aria-disabled', 'true')
    expect(periodo).toHaveAttribute('title', 'Disponible al conectar datos reales')

    const tarjetas = [
      { title: 'Jugadores activos', value: '248', subtitle: '+12 este mes' },
      { title: 'Recaudación', value: '85%', subtitle: 'Cuotas del período' },
      { title: 'Partidos disputados', value: '32', subtitle: 'Temporada actual' },
      { title: 'Categorías', value: '8', subtitle: 'Planteles activos' },
    ]

    for (const tarjeta of tarjetas) {
      const titulo = screen.getByRole('heading', { level: 2, name: tarjeta.title })
      const card = titulo.closest('article')
      expect(card).not.toBeNull()
      expect(within(card!).getByText(tarjeta.value)).toHaveClass('font-mono')
      expect(within(card!).getByText(tarjeta.subtitle)).toBeInTheDocument()
    }

    expect(screen.queryByText('Rol vigente: Admin de Club')).not.toBeInTheDocument()
  })

  it('ADMIN_CLUB tiene acciones habilitadas según RBAC y tooltip en Categorías', () => {
    mocks.user = makeClubUser()
    renderHome()

    expect(screen.getByRole('link', { name: 'Abrir Jugadores activos' })).toHaveAttribute(
      'href',
      '/padron',
    )
    expect(screen.getByRole('link', { name: 'Abrir Recaudación' })).toHaveAttribute(
      'href',
      '/cuotas',
    )
    expect(screen.getByRole('link', { name: 'Abrir Partidos disputados' })).toHaveAttribute(
      'href',
      '/partidos',
    )

    const categorias = screen.getByRole('button', {
      name: 'Categorías: Disponible al conectar datos reales',
    })
    expect(categorias).toHaveAttribute('aria-disabled', 'true')
    expect(categorias).toHaveAttribute('title', 'Disponible al conectar datos reales')
  })

  it('ENTRENADOR no recibe enlace a Cuotas ni a Partidos y ve el tooltip de pendiente', () => {
    mocks.user = makeClubUser({ rol: 'ENTRENADOR' })
    renderHome()

    expect(screen.getByRole('link', { name: 'Abrir Jugadores activos' })).toHaveAttribute(
      'href',
      '/padron',
    )

    for (const nombre of ['Recaudación', 'Partidos disputados', 'Categorías']) {
      expect(screen.queryByRole('link', { name: `Abrir ${nombre}` })).not.toBeInTheDocument()
      const boton = screen.getByRole('button', {
        name: `${nombre}: Disponible al conectar datos reales`,
      })
      expect(boton).toHaveAttribute('aria-disabled', 'true')
      expect(boton).toHaveAttribute('title', 'Disponible al conectar datos reales')
    }
  })

  it('sin rol vigente ni alcance mantiene los textos por defecto de Liga', () => {
    mocks.user = makeUser({
      rol: null,
      idLiga: null,
      idClub: null,
      nombreLiga: null,
      nombreClub: null,
    })
    renderHome()

    expect(screen.getByText('Rol vigente: Sin rol vigente')).toBeInTheDocument()
    expect(screen.getByText('Institución: Sin alcance')).toBeInTheDocument()
  })

  it('usa fallback institucional de Liga cuando falta el nombre', () => {
    mocks.user = makeUser({ nombreLiga: '  ', nombreClub: null })
    renderHome()

    expect(screen.getByText('Institución: Liga')).toBeInTheDocument()
  })
})
