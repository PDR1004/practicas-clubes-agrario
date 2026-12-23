import { render, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthMeResponse } from '../auth/authMe.ts'

const mockAuth = vi.hoisted(() => ({
  authenticated: true,
  roles: [] as string[],
  hasRole: () => true,
  logout: vi.fn(),
}))

const mockCurrentUser = vi.hoisted(() => ({
  user: null as AuthMeResponse | null,
}))

vi.mock('../auth/AuthContext.tsx', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('../auth/CurrentUserGate.tsx', () => ({
  useCurrentUser: () => mockCurrentUser.user,
}))

import { AppLayout, SIDEBAR_COLLAPSED_KEY, obtenerIniciales } from './AppLayout.tsx'
import { ThemeProvider, THEME_ACTIVE_HINT_KEY, themeStorageKey } from '../theme/ThemeContext.tsx'

function makeUser(overrides: Partial<AuthMeResponse> = {}): AuthMeResponse {
  return {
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
    ...overrides,
  }
}

function renderLayout(initialEntries: string[] = ['/']) {
  const userKey = mockCurrentUser.user?.username?.trim() || String(mockCurrentUser.user?.idUsuario ?? 'anon')
  return render(
    <ThemeProvider userKey={userKey}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<p>contenido del hijo</p>} />
            <Route path="padron" element={<p>contenido padron</p>} />
            <Route path="usuarios" element={<p>contenido usuarios</p>} />
            <Route path="perfil" element={<p>contenido perfil</p>} />
            <Route path="configuracion" element={<p>contenido configuracion</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

function sidebarEl(): HTMLElement {
  const sidebar = document.getElementById('app-sidebar')
  expect(sidebar).not.toBeNull()
  return sidebar as HTMLElement
}

function navLabels(): string[] {
  const nav = screen.getByRole('navigation', { name: 'Secciones' })
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent?.trim() ?? '')
}

describe('AppLayout', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
    document.documentElement.className = ''
    document.body.style.removeProperty('overflow')
    mockAuth.roles = []
    mockAuth.logout.mockReset()
    mockCurrentUser.user = makeUser()
  })

  it('renderiza el outlet y el branding del club con su escudo', () => {
    renderLayout()

    expect(screen.getByText('contenido del hijo')).toBeInTheDocument()
    const sidebar = within(sidebarEl())
    expect(sidebar.getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(sidebar.getByText('GESTIÓN DEPORTIVA')).toBeInTheDocument()
    expect(sidebar.queryByText('Clubes Agrario')).not.toBeInTheDocument()
    const escudo = sidebar.getByRole('img', { name: 'Escudo de Club Agrario Rocamora' })
    expect(escudo).toBeInTheDocument()
    expect(escudo).toHaveAttribute('src')
  })

  it('usa el nombre real del club y el fallback cuando falta', () => {
    mockCurrentUser.user = makeUser({ nombreClub: 'Club Atlético Rocamora' })
    const primero = renderLayout()

    expect(within(sidebarEl()).getByText('Club Atlético Rocamora')).toBeInTheDocument()
    expect(
      within(sidebarEl()).getByRole('img', { name: 'Escudo de Club Atlético Rocamora' }),
    ).toBeInTheDocument()
    primero.unmount()

    mockCurrentUser.user = makeUser({ nombreClub: null })
    renderLayout()

    expect(within(sidebarEl()).getByText('Club')).toBeInTheDocument()
    expect(within(sidebarEl()).getByText('GESTIÓN DEPORTIVA')).toBeInTheDocument()
    expect(within(sidebarEl()).getByRole('img', { name: 'Escudo de Club' })).toBeInTheDocument()
  })

  it('resuelve el branding por alcance idLiga/idClub y no por el nombre del rol', () => {
    mockCurrentUser.user = makeUser({
      rol: 'ADMIN_CLUB',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
    })
    const liga = renderLayout()

    const asideLiga = within(sidebarEl())
    expect(asideLiga.getByText('Liga de Desarrollo')).toBeInTheDocument()
    expect(asideLiga.getByText('LIGA')).toBeInTheDocument()
    const logoLiga = asideLiga.getByRole('img', { name: 'Logo de Liga de Desarrollo' })
    expect(logoLiga).toHaveAttribute('src')
    expect(sidebarEl().querySelector('svg.lucide-landmark')).toBeNull()
    expect(asideLiga.queryByRole('img', { name: /Escudo/ })).not.toBeInTheDocument()
    expect(asideLiga.queryByAltText(/Escudo/)).not.toBeInTheDocument()
    expect(
      asideLiga.getByRole('img', { name: 'Avatar de Administrador Club' }),
    ).toBeInTheDocument()
    liga.unmount()

    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      idLiga: null,
      idClub: 1,
      nombreLiga: null,
      nombreClub: 'Club Agrario Rocamora',
    })
    renderLayout()

    const asideClub = within(sidebarEl())
    expect(asideClub.getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(asideClub.getByText('GESTIÓN DEPORTIVA')).toBeInTheDocument()
    expect(
      asideClub.getByRole('img', { name: 'Escudo de Club Agrario Rocamora' }),
    ).toBeInTheDocument()
  })

  it('usa el fallback de liga y el branding neutro cuando no hay institucion valida', () => {
    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      idLiga: 4,
      idClub: null,
      nombreLiga: null,
      nombreClub: null,
    })
    const liga = renderLayout()

    expect(within(sidebarEl()).getByText('Gestión de Liga')).toBeInTheDocument()
    expect(within(sidebarEl()).getByText('LIGA')).toBeInTheDocument()
    liga.unmount()

    mockCurrentUser.user = makeUser({
      rol: 'ADMIN_CLUB',
      idLiga: null,
      idClub: null,
      nombreLiga: null,
      nombreClub: null,
    })
    renderLayout()

    const aside = within(sidebarEl())
    expect(aside.getByText('Sin institución')).toBeInTheDocument()
    expect(aside.getByText('SIN INSTITUCIÓN')).toBeInTheDocument()
    expect(sidebarEl().querySelector('svg.lucide-landmark')).not.toBeNull()
    expect(aside.queryByRole('img', { name: /Escudo/ })).not.toBeInTheDocument()
  })

  it('muestra nombre completo, rol legible, avatar con iniciales y toggle compacto en la topbar', async () => {
    renderLayout()

    const topbar = within(screen.getByRole('banner'))
    expect(topbar.getByText('Administrador Club')).toBeInTheDocument()
    expect(topbar.getByText('Admin de Club')).toBeInTheDocument()
    expect(topbar.getByText('Inicio')).toBeInTheDocument()

    const avatar = topbar.getByRole('img', { name: 'Avatar de Administrador Club' })
    expect(avatar).toHaveTextContent('AC')
    expect(avatar).toHaveAttribute('title', 'Administrador Club · Admin de Club')

    const toggle = topbar.getByRole('button', { name: 'Cambiar a modo claro' })
    expect(toggle).toHaveAttribute('title', 'Cambiar a modo claro')
    expect(toggle.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('group', { name: 'Tema de la interfaz' })).not.toBeInTheDocument()

    await userEvent.click(toggle)

    const toggleClaro = topbar.getByRole('button', { name: 'Cambiar a modo oscuro' })
    expect(toggleClaro).toHaveAttribute('title', 'Cambiar a modo oscuro')
    expect(toggleClaro.querySelector('svg')).not.toBeNull()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(themeStorageKey('admin-club'))).toBe('light')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('light')
  })

  it('muestra iniciales AL para Administrador Liga y la seccion activa segun la ruta', () => {
    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      nombre: 'Administrador',
      apellido: 'Liga',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
    })
    renderLayout(['/usuarios'])

    const topbar = within(screen.getByRole('banner'))
    expect(topbar.getByText('Administrador Liga')).toBeInTheDocument()
    expect(topbar.getByText('Superadmin')).toBeInTheDocument()
    expect(topbar.getByRole('img', { name: 'Avatar de Administrador Liga' })).toHaveTextContent('AL')
    expect(topbar.getByText('Usuarios')).toBeInTheDocument()
    expect(screen.getByText('contenido usuarios')).toBeInTheDocument()
  })

  it('muestra Perfil y Configuración como seccion activa en sus rutas', () => {
    const perfil = renderLayout(['/perfil'])
    expect(within(screen.getByRole('banner')).getByText('Perfil')).toBeInTheDocument()
    expect(screen.getByText('contenido perfil')).toBeInTheDocument()
    perfil.unmount()

    renderLayout(['/configuracion'])
    expect(within(screen.getByRole('banner')).getByText('Configuración')).toBeInTheDocument()
    expect(screen.getByText('contenido configuracion')).toBeInTheDocument()
  })

  it('calcula iniciales con fallbacks de username, id o signo de pregunta', () => {
    expect(obtenerIniciales({ nombre: 'Ana', apellido: 'López' })).toBe('AL')
    expect(obtenerIniciales({ nombre: null, apellido: null, username: 'ana.lopez' })).toBe('AL')
    expect(obtenerIniciales({ nombre: null, apellido: null, username: 'mari' })).toBe('MA')
    expect(
      obtenerIniciales({ nombre: null, apellido: null, username: null, idUsuario: 7 }),
    ).toBe('7')
    expect(
      obtenerIniciales({ nombre: null, apellido: null, username: null, idUsuario: null }),
    ).toBe('?')
  })

  it('el pie del sidebar muestra el perfil clickeable y un logout independiente', () => {
    renderLayout()

    const sidebar = within(sidebarEl())
    const perfil = sidebar.getByRole('link', { name: 'Ver perfil de Administrador Club' })
    expect(perfil).toHaveAttribute('href', '/perfil')
    expect(perfil).toHaveAttribute('title', 'Ver perfil de Administrador Club')
    expect(
      within(perfil).getByRole('img', { name: 'Avatar de Administrador Club' }),
    ).toHaveTextContent('AC')
    expect(within(perfil).getByText('Administrador Club')).toBeInTheDocument()
    expect(within(perfil).getByText('Admin de Club')).toBeInTheDocument()

    const logout = sidebar.getByRole('button', { name: 'Cerrar sesión' })
    expect(logout).toHaveAttribute('title', 'Cerrar sesión')
    expect(logout.querySelector('svg')).not.toBeNull()
    expect(perfil.contains(logout)).toBe(false)
  })

  it('colapsa y expande el sidebar, persiste la preferencia y mantiene controles accesibles', async () => {
    const primera = renderLayout()
    const shell = sidebarEl().parentElement as HTMLElement
    expect(shell.className).not.toMatch(/collapsed/i)
    expect(shell).toHaveAttribute('data-collapsed', 'false')

    const colapsar = screen.getByRole('button', { name: 'Colapsar menú' })
    expect(colapsar).toHaveAttribute('aria-expanded', 'true')
    expect(colapsar).toHaveAttribute('aria-controls', 'app-sidebar')

    await userEvent.click(colapsar)

    const expandir = screen.getByRole('button', { name: 'Expandir menú' })
    expect(expandir).toHaveAttribute('aria-expanded', 'false')
    expect(expandir).toHaveAttribute('aria-controls', 'app-sidebar')
    expect(shell.className).toMatch(/collapsed/i)
    expect(shell).toHaveAttribute('data-collapsed', 'true')
    expect(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('true')
    const sidebar = within(sidebarEl())
    const logoutColapsado = sidebar.getByRole('button', { name: 'Cerrar sesión' })
    expect(logoutColapsado).toHaveAttribute('aria-label', 'Cerrar sesión')
    expect(logoutColapsado).toHaveAttribute('title', 'Cerrar sesión')
    const perfilColapsado = sidebar.getByRole('link', {
      name: 'Ver perfil de Administrador Club',
    })
    expect(perfilColapsado).toHaveAttribute('href', '/perfil')
    expect(perfilColapsado).toHaveAttribute('title', 'Ver perfil de Administrador Club')
    expect(
      within(perfilColapsado).getByRole('img', { name: 'Avatar de Administrador Club' }),
    ).toHaveTextContent('AC')
    const linkColapsado = sidebar.getByRole('link', { name: 'Inicio' })
    expect(linkColapsado).toHaveAttribute('title', 'Inicio')
    primera.unmount()

    const segunda = renderLayout()
    const shellColapsado = sidebarEl().parentElement as HTMLElement
    expect(shellColapsado.className).toMatch(/collapsed/i)
    expect(shellColapsado).toHaveAttribute('data-collapsed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Expandir menú' }))

    expect(screen.getByRole('button', { name: 'Colapsar menú' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(shellColapsado.className).not.toMatch(/collapsed/i)
    expect(shellColapsado).toHaveAttribute('data-collapsed', 'false')
    expect(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('false')
    segunda.unmount()
  })

  it('abre y cierra el drawer movil con el boton X, el backdrop y Escape', async () => {
    renderLayout()

    const abrir = screen.getByRole('button', { name: 'Abrir menú' })
    expect(abrir).toHaveAttribute('aria-controls', 'app-sidebar')
    expect(abrir).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(abrir)
    expect(abrir).toHaveAttribute('aria-expanded', 'true')
    expect(sidebarEl().className).toMatch(/drawerOpen/i)

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }))
    expect(abrir).toHaveAttribute('aria-expanded', 'false')
    expect(sidebarEl().className).not.toMatch(/drawerOpen/i)
    expect(
      screen.queryByRole('button', { name: 'Cerrar menú al tocar fuera' }),
    ).not.toBeInTheDocument()

    await userEvent.click(abrir)
    expect(abrir).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar menú al tocar fuera' }))
    expect(abrir).toHaveAttribute('aria-expanded', 'false')
    expect(sidebarEl().className).not.toMatch(/drawerOpen/i)

    await userEvent.click(abrir)
    expect(abrir).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    expect(abrir).toHaveAttribute('aria-expanded', 'false')
    expect(sidebarEl().className).not.toMatch(/drawerOpen/i)
  })

  it('el drawer movil muestra el perfil y navega a /perfil cerrando el drawer', async () => {
    renderLayout()

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
    const sidebar = within(sidebarEl())
    expect(sidebar.getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(sidebar.getByText('GESTIÓN DEPORTIVA')).toBeInTheDocument()
    expect(sidebar.getByText('Administrador Club')).toBeInTheDocument()
    expect(sidebar.getByText('Admin de Club')).toBeInTheDocument()
    expect(sidebar.getByRole('img', { name: 'Avatar de Administrador Club' })).toHaveTextContent(
      'AC',
    )
    const perfil = sidebar.getByRole('link', { name: 'Ver perfil de Administrador Club' })
    expect(perfil).toHaveAttribute('href', '/perfil')

    await userEvent.click(perfil)

    expect(await screen.findByText('contenido perfil')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(sidebarEl().className).not.toMatch(/drawerOpen/i)
  })

  it('el boton Cerrar sesion del sidebar dispara el logout', async () => {
    renderLayout()

    await userEvent.click(within(sidebarEl()).getByRole('button', { name: 'Cerrar sesión' }))

    expect(mockAuth.logout).toHaveBeenCalledOnce()
  })

  it('abre el dropdown de cuenta con sus tres acciones y lo cierra con Escape devolviendo foco', async () => {
    renderLayout()

    const topbar = within(screen.getByRole('banner'))
    const trigger = topbar.getByRole('button', {
      name: 'Menú de cuenta de Administrador Club',
    })
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAttribute('aria-controls', 'profile-menu')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await userEvent.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const menu = screen.getByRole('menu', { name: 'Menú de cuenta' })
    expect(menu).toHaveAttribute('id', 'profile-menu')
    const items = within(menu).getAllByRole('menuitem')
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'Mi perfil',
      'Configuración',
      'Cerrar sesión',
    ])
    expect(within(menu).getByRole('separator')).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Mi perfil' })).toHaveAttribute(
      'href',
      '/perfil',
    )
    expect(within(menu).getByRole('menuitem', { name: 'Configuración' })).toHaveAttribute(
      'href',
      '/configuracion',
    )
    expect(within(menu).queryByText(/notificaci|campana/i)).not.toBeInTheDocument()

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('cierra el dropdown al hacer click afuera o al navegar', async () => {
    renderLayout()

    const trigger = screen.getByRole('button', {
      name: 'Menú de cuenta de Administrador Club',
    })

    await userEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await userEvent.click(screen.getByText('contenido del hijo'))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await userEvent.click(within(sidebarEl()).getByRole('link', { name: 'Padron' }))
    expect(await screen.findByText('contenido padron')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('navega desde el dropdown a Mi perfil y Configuración cerrando el menu', async () => {
    renderLayout()

    const trigger = screen.getByRole('button', {
      name: 'Menú de cuenta de Administrador Club',
    })

    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Mi perfil' }))
    expect(await screen.findByText('contenido perfil')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Configuración' }))
    expect(await screen.findByText('contenido configuracion')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('Cerrar sesion desde el dropdown ejecuta logout y cierra el menu', async () => {
    renderLayout()

    const trigger = screen.getByRole('button', {
      name: 'Menú de cuenta de Administrador Club',
    })
    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))

    expect(mockAuth.logout).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('SUPERADMIN ve solo Inicio, Partidos y Usuarios con el logo de liga', () => {
    mockCurrentUser.user = makeUser({
      rol: 'SUPERADMIN',
      idLiga: 4,
      idClub: null,
      nombreLiga: 'Liga de Desarrollo',
      nombreClub: null,
    })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Partidos', 'Usuarios'])
    const aside = within(sidebarEl())
    expect(aside.getByText('Liga de Desarrollo')).toBeInTheDocument()
    expect(aside.getByText('LIGA')).toBeInTheDocument()
    expect(aside.queryByText('Clubes Agrario')).not.toBeInTheDocument()
    expect(aside.queryByText('Club Agrario Rocamora')).not.toBeInTheDocument()
    expect(aside.getByRole('img', { name: 'Logo de Liga de Desarrollo' })).toHaveAttribute('src')
    expect(aside.queryByRole('img', { name: /Escudo/ })).not.toBeInTheDocument()
    expect(aside.queryByAltText(/Escudo/)).not.toBeInTheDocument()
  })

  it('ADMIN_CLUB ve los 7 modulos con el branding del club', () => {
    renderLayout()

    expect(navLabels()).toEqual([
      'Inicio',
      'Padron',
      'Fichajes',
      'Cuotas',
      'Partidos',
      'Convocatorias',
      'Usuarios',
    ])
    expect(within(sidebarEl()).getByText('Club Agrario Rocamora')).toBeInTheDocument()
    expect(
      within(sidebarEl()).getByRole('img', { name: 'Escudo de Club Agrario Rocamora' }),
    ).toBeInTheDocument()
  })

  it('TESORERO ve Inicio, Padron y Cuotas', () => {
    mockCurrentUser.user = makeUser({ rol: 'TESORERO' })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Padron', 'Cuotas'])
  })

  it('DELEGADO ve Inicio, Padron, Fichajes, Partidos y Convocatorias', () => {
    mockCurrentUser.user = makeUser({ rol: 'DELEGADO' })

    renderLayout()

    expect(navLabels()).toEqual([
      'Inicio',
      'Padron',
      'Fichajes',
      'Partidos',
      'Convocatorias',
    ])
  })

  it('ENTRENADOR ve Inicio, Padron y Convocatorias', () => {
    mockCurrentUser.user = makeUser({ rol: 'ENTRENADOR' })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Padron', 'Convocatorias'])
  })

  it('arma la navegacion con el rol vigente de /auth/me y no con los roles del token', () => {
    mockAuth.roles = ['SUPERADMIN']
    mockCurrentUser.user = makeUser({ rol: 'TESORERO' })

    renderLayout()

    expect(navLabels()).toEqual(['Inicio', 'Padron', 'Cuotas'])
  })
})
