import { NavLink, Outlet } from 'react-router-dom'
import { Landmark } from 'lucide-react'
import logoUrl from '../../assets/logo-club.jpg'
import { useAuth } from '../auth/AuthContext.tsx'
import { useCurrentUser } from '../auth/CurrentUserGate.tsx'
import { HOME_PATH, navItemsFor } from '../constants/navigation.ts'
import { isCanonicalRole } from '../models/role.ts'
import styles from './AppLayout.module.css'

/**
 * Layout base mobile-first: en pantallas chicas la navegacion es una barra horizontal
 * desplazable; desde 768px pasa a ser una columna lateral con el escudo del club al pie
 * (RNF01 / RNF02). La sesion de liga usa branding neutro sin escudo ni paleta de club.
 */
export function AppLayout() {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const esLiga = user.rol === 'SUPERADMIN'
  const items = navItemsFor(user.rol && isCanonicalRole(user.rol) ? [user.rol] : [])
  const ligaName = user.nombreLiga?.trim() || 'Gestión de Liga'
  const clubName = user.nombreClub?.trim() || 'Club Agrario Rocamora'

  return (
    <div className={styles.shell}>
      <div className={`${styles.sidebar} ${esLiga ? styles.sidebarLiga : ''}`}>
        <header className={styles.header}>
          <span className={styles.brand}>
            {esLiga ? (
              <>
                <Landmark className={styles.brandIcon} aria-hidden="true" />
                <span>{ligaName}</span>
              </>
            ) : (
              clubName
            )}
          </span>
          <button type="button" className={styles.logout} onClick={logout}>
            Salir
          </button>
        </header>

        <nav className={styles.nav} aria-label="Secciones">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === HOME_PATH}
              className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
            >
              {/*
                v1 - propuesta original para mostrar al equipo: un mismo icono de pelota
                en todas las secciones. Se conserva el componente en ./FootballIcon.tsx.
                Para volver a esa version, descomentar el import y esta linea.
                <FootballIcon className={styles.icon} />
              */}
              <item.icon className={styles.icon} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {!esLiga && (
          <img className={styles.logo} src={logoUrl} alt={`Escudo de ${clubName}`} />
        )}
      </div>

      <main className={styles.main}>
        <div className={styles.panel}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
