import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext.tsx'
import { useCurrentUser } from '../auth/CurrentUserGate.tsx'
import { HOME_PATH, NAV_ITEMS, navItemsFor } from '../constants/navigation.ts'
import { etiquetaRol, isCanonicalRole } from '../models/role.ts'
import { ThemeToggle } from '../theme/ThemeToggle.tsx'
import { InstitutionMark, resolveInstitution } from './InstitutionalBrand.tsx'
import styles from './AppLayout.module.css'

/** Preferencia local del sidebar colapsado en desktop. */
export const SIDEBAR_COLLAPSED_KEY = 'clubes:layout:sidebar-collapsed'

type InitialsUser = {
  nombre?: string | null
  apellido?: string | null
  username?: string | null
  idUsuario?: number | null
}

function inicialDe(value: string): string {
  return Array.from(value.trim())[0]?.toUpperCase() ?? ''
}

/**
 * Iniciales para el avatar de la topbar a partir de nombre/apellido.
 * Si faltan, cae al username, al id o a `?` para no dejar el avatar vacio.
 */
export function obtenerIniciales(user: InitialsUser): string {
  const nombre = user.nombre?.trim()
  const apellido = user.apellido?.trim()

  if (nombre || apellido) {
    if (nombre && apellido) {
      return `${inicialDe(nombre)}${inicialDe(apellido)}`
    }
    const palabras = (nombre ?? apellido ?? '').split(/\s+/).filter(Boolean)
    if (palabras.length > 1) {
      return `${inicialDe(palabras[0])}${inicialDe(palabras[palabras.length - 1])}`
    }
    return inicialDe(palabras[0] ?? '') || '?'
  }

  const username = user.username?.trim()
  if (username) {
    const partes = username.split(/[\s._-]+/).filter(Boolean)
    if (partes.length > 1) {
      return `${inicialDe(partes[0])}${inicialDe(partes[1])}`
    }
    const alfanumerico = username.replace(/[^a-zA-Z0-9]/g, '')
    return alfanumerico.slice(0, 2).toUpperCase() || '?'
  }

  if (user.idUsuario !== null && user.idUsuario !== undefined) {
    return String(user.idUsuario).slice(0, 2)
  }
  return '?'
}

function leerSidebarColapsado(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
  } catch {
    return false
  }
}

function persistirSidebarColapsado(colapsado: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, colapsado ? 'true' : 'false')
  } catch {
    // Sin acceso a localStorage: el estado sigue activo en memoria.
  }
}

function etiquetaSeccion(pathname: string): string {
  const exacta = NAV_ITEMS.find((item) => item.path === pathname)
  if (exacta) {
    return exacta.label
  }
  if (pathname !== HOME_PATH) {
    const anidada = NAV_ITEMS.filter(
      (item) => item.path !== HOME_PATH && pathname.startsWith(`${item.path}/`),
    ).sort((a, b) => b.path.length - a.path.length)[0]
    if (anidada) {
      return anidada.label
    }
  }
  return NAV_ITEMS.find((item) => item.path === HOME_PATH)?.label ?? 'Inicio'
}

/**
 * AppShell de tres zonas: sidebar fija colapsable (o drawer off-canvas en movil),
 * topbar fija con seccion activa, perfil y toggle compacto de tema, y contenido
 * principal. El alcance institucional se resuelve por `idLiga`/`idClub`: la liga
 * usa marca neutra y el club muestra su escudo.
 */
export function AppLayout() {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const location = useLocation()
  const institution = resolveInstitution(user)
  const esClub = institution.kind === 'club'
  const subtituloInstitucional =
    institution.kind === 'liga'
      ? 'LIGA'
      : institution.kind === 'club'
        ? 'GESTIÓN DEPORTIVA'
        : 'SIN INSTITUCIÓN'
  const items = navItemsFor(user.rol && isCanonicalRole(user.rol) ? [user.rol] : [])
  const [colapsado, setColapsado] = useState(leerSidebarColapsado)
  const [drawerAbierto, setDrawerAbierto] = useState(false)

  const nombreCompleto = [user.nombre, user.apellido]
    .map((parte) => parte?.trim())
    .filter(Boolean)
    .join(' ')
  const nombreVisible = nombreCompleto || user.username?.trim() || 'Usuario'
  const rolLegible = etiquetaRol(user.rol)
  const iniciales = obtenerIniciales(user)
  const seccionActiva = etiquetaSeccion(location.pathname)

  // Cualquier navegacion cierra el drawer movil.
  useEffect(() => {
    setDrawerAbierto(false)
  }, [location.pathname])

  useEffect(() => {
    if (!drawerAbierto) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerAbierto(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [drawerAbierto])

  useEffect(() => {
    if (!drawerAbierto) {
      return
    }
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflowPrevio
    }
  }, [drawerAbierto])

  const alternarSidebar = () => {
    const siguiente = !colapsado
    setColapsado(siguiente)
    persistirSidebarColapsado(siguiente)
  }

  const cerrarSesion = () => {
    setDrawerAbierto(false)
    logout()
  }

  return (
    <div
      className={`${styles.shell} ${colapsado ? styles.shellCollapsed : ''}`}
      data-collapsed={colapsado ? 'true' : 'false'}
    >
      <aside
        id="app-sidebar"
        className={`${styles.sidebar} ${drawerAbierto ? styles.drawerOpen : ''}`}
        aria-label="Navegación principal"
      >
        <div className={styles.sidebarHeader}>
          <div className={styles.brandBlock}>
            <span
              className={`${styles.markFrame} ${esClub ? styles.clubMark : styles.genericMark}`}
            >
              <InstitutionMark user={user} className={styles.brandMark} />
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandName} title={institution.nombre}>
                {institution.nombre}
              </span>
              <span className={styles.brandSubtitle}>{subtituloInstitucional}</span>
            </span>
          </div>
          <button
            type="button"
            className={styles.drawerClose}
            aria-label="Cerrar menú"
            onClick={() => setDrawerAbierto(false)}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Secciones">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === HOME_PATH}
              title={colapsado ? item.label : undefined}
              aria-label={colapsado ? item.label : undefined}
              className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
              onClick={() => setDrawerAbierto(false)}
            >
              <item.icon className={styles.icon} aria-hidden="true" />
              <span className={styles.linkLabel}>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <button
            type="button"
            className={styles.logout}
            onClick={cerrarSesion}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut className={styles.icon} aria-hidden="true" />
            <span className={styles.logoutLabel}>Cerrar sesión</span>
          </button>
        </div>

        <button
          type="button"
          className={styles.collapseButton}
          onClick={alternarSidebar}
          aria-label={colapsado ? 'Expandir menú' : 'Colapsar menú'}
          title={colapsado ? 'Expandir menú' : 'Colapsar menú'}
          aria-expanded={!colapsado}
          aria-controls="app-sidebar"
        >
          {colapsado ? (
            <ChevronRight size={14} aria-hidden="true" />
          ) : (
            <ChevronLeft size={14} aria-hidden="true" />
          )}
        </button>
      </aside>

      {drawerAbierto ? (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Cerrar menú al tocar fuera"
          onClick={() => setDrawerAbierto(false)}
        />
      ) : null}

      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuButton}
              aria-label="Abrir menú"
              aria-controls="app-sidebar"
              aria-expanded={drawerAbierto}
              onClick={() => setDrawerAbierto(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <span className={styles.sectionTitle}>{seccionActiva}</span>
          </div>

          <div className={styles.topbarRight}>
            <ThemeToggle className={styles.themeButton} />
            <div className={styles.profile}>
              <span className={styles.profileText}>
                <span className={styles.profileName}>{nombreVisible}</span>
                <span className={styles.profileRole}>{rolLegible}</span>
              </span>
              <span
                className={styles.avatar}
                role="img"
                aria-label={`Avatar de ${nombreVisible}`}
                title={`${nombreVisible} · ${rolLegible}`}
              >
                {iniciales}
              </span>
            </div>
          </div>
        </header>

        <main className={styles.main}>
          <div className={styles.panel}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
