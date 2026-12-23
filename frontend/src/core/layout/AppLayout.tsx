import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LogOut, Menu, Settings, User, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext.tsx'
import { useCurrentUser } from '../auth/CurrentUserGate.tsx'
import { UserAvatar } from '../auth/UserAvatar.tsx'
import { obtenerIniciales, obtenerNombreVisible } from '../auth/userDisplay.ts'
import {
  CONFIGURACION_PATH,
  HOME_PATH,
  NAV_ITEMS,
  PERFIL_PATH,
  navItemsFor,
} from '../constants/navigation.ts'
import { etiquetaRol, isCanonicalRole } from '../models/role.ts'
import { ThemeToggle } from '../theme/ThemeToggle.tsx'
import { InstitutionMark, resolveInstitution } from './InstitutionalBrand.tsx'
import styles from './AppLayout.module.css'

export { obtenerIniciales }

/** Preferencia local del sidebar colapsado en desktop. */
export const SIDEBAR_COLLAPSED_KEY = 'clubes:layout:sidebar-collapsed'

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
  if (pathname === PERFIL_PATH) {
    return 'Perfil'
  }
  if (pathname === CONFIGURACION_PATH) {
    return 'Configuración'
  }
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
 * topbar fija con seccion activa, toggle compacto de tema y dropdown de cuenta, y
 * contenido principal. El alcance institucional se resuelve por `idLiga`/`idClub`:
 * la liga muestra su logo y el club su escudo; el fallback sin alcance usa Landmark.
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
  const [menuAbierto, setMenuAbierto] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const profileButtonRef = useRef<HTMLButtonElement>(null)

  const nombreVisible = obtenerNombreVisible(user)
  const rolLegible = etiquetaRol(user.rol)
  const seccionActiva = etiquetaSeccion(location.pathname)

  // Cualquier navegacion cierra el drawer movil y el menu de cuenta.
  useEffect(() => {
    setDrawerAbierto(false)
    setMenuAbierto(false)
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

  useEffect(() => {
    if (!menuAbierto) {
      return
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setMenuAbierto(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuAbierto(false)
        profileButtonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuAbierto])

  const alternarSidebar = () => {
    const siguiente = !colapsado
    setColapsado(siguiente)
    persistirSidebarColapsado(siguiente)
  }

  const abrirDrawer = () => {
    setMenuAbierto(false)
    setDrawerAbierto(true)
  }

  const cerrarSesion = () => {
    setDrawerAbierto(false)
    setMenuAbierto(false)
    logout()
  }

  const manejarTeclasMenu = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      return
    }
    const elementos = Array.from(
      profileMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    )
    if (elementos.length === 0) {
      return
    }
    event.preventDefault()
    const actual = elementos.indexOf(document.activeElement as HTMLElement)
    let siguiente = 0
    if (event.key === 'End') {
      siguiente = elementos.length - 1
    } else if (event.key === 'ArrowUp') {
      siguiente = actual <= 0 ? elementos.length - 1 : actual - 1
    } else if (event.key === 'ArrowDown') {
      siguiente = actual === -1 || actual === elementos.length - 1 ? 0 : actual + 1
    }
    elementos[siguiente]?.focus()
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
          <div className={styles.sidebarProfileRow}>
            <NavLink
              to={PERFIL_PATH}
              end
              className={({ isActive }) =>
                isActive
                  ? `${styles.sidebarProfileLink} ${styles.sidebarProfileLinkActive}`
                  : styles.sidebarProfileLink
              }
              aria-label={`Ver perfil de ${nombreVisible}`}
              title={`Ver perfil de ${nombreVisible}`}
              onClick={() => setDrawerAbierto(false)}
            >
              <UserAvatar user={user} size="md" />
              <span className={styles.sidebarProfileText}>
                <span className={styles.sidebarProfileName}>{nombreVisible}</span>
                <span className={styles.sidebarProfileRole}>{rolLegible}</span>
              </span>
            </NavLink>
            <button
              type="button"
              className={styles.sidebarLogout}
              onClick={cerrarSesion}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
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
              onClick={abrirDrawer}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <span className={styles.sectionTitle}>{seccionActiva}</span>
          </div>

          <div className={styles.topbarRight}>
            <ThemeToggle className={styles.themeButton} />
            <div className={styles.profileMenuWrap} ref={profileMenuRef}>
              <button
                ref={profileButtonRef}
                type="button"
                className={styles.profileButton}
                aria-haspopup="menu"
                aria-expanded={menuAbierto}
                aria-controls="profile-menu"
                aria-label={`Menú de cuenta de ${nombreVisible}`}
                onClick={() => setMenuAbierto((abierto) => !abierto)}
              >
                <span className={styles.profileText}>
                  <span className={styles.profileName}>{nombreVisible}</span>
                  <span className={styles.profileRole}>{rolLegible}</span>
                </span>
                <UserAvatar
                  user={user}
                  size="md"
                  title={`${nombreVisible} · ${rolLegible}`}
                />
              </button>

              {menuAbierto ? (
                <div
                  id="profile-menu"
                  className={styles.profileMenu}
                  role="menu"
                  aria-label="Menú de cuenta"
                  onKeyDown={manejarTeclasMenu}
                >
                  <Link
                    to={PERFIL_PATH}
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={() => setMenuAbierto(false)}
                  >
                    <User size={16} aria-hidden="true" />
                    <span>Mi perfil</span>
                  </Link>
                  <Link
                    to={CONFIGURACION_PATH}
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={() => setMenuAbierto(false)}
                  >
                    <Settings size={16} aria-hidden="true" />
                    <span>Configuración</span>
                  </Link>
                  <div className={styles.menuDivider} role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={cerrarSesion}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              ) : null}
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
