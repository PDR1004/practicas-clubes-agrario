import { NavLink, Outlet } from 'react-router-dom'
import logoUrl from '../../assets/logo-club.jpg'
import { useAuth } from '../auth/AuthContext.tsx'
import { HOME_PATH, navItemsFor } from '../constants/navigation.ts'
import { APP_NAME } from '../constants/app.ts'
import { FootballIcon } from './FootballIcon.tsx'
import styles from './AppLayout.module.css'

/**
 * Layout base mobile-first: en pantallas chicas la navegacion es una barra horizontal
 * desplazable; desde 768px pasa a ser una columna lateral con el escudo del club al pie
 * (RNF01 / RNF02).
 */
export function AppLayout() {
  const { roles, logout } = useAuth()
  const items = navItemsFor(roles)

  return (
    <div className={styles.shell}>
      <div className={styles.sidebar}>
        <header className={styles.header}>
          <span className={styles.brand}>{APP_NAME}</span>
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
              <FootballIcon className={styles.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <img className={styles.logo} src={logoUrl} alt="Club Agrario de Rocamora" />
      </div>

      <main className={styles.main}>
        <div className={styles.panel}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
