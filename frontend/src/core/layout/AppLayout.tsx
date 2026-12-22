import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { useCurrentUser } from '../auth/CurrentUserGate.tsx'
import { HOME_PATH, navItemsFor } from '../constants/navigation.ts'
import { isCanonicalRole } from '../models/role.ts'
import { ThemeToggle } from '../theme/ThemeToggle.tsx'
import { InstitutionMark, resolveInstitution } from './InstitutionalBrand.tsx'
import styles from './AppLayout.module.css'

/**
 * Layout base mobile-first: en pantallas chicas la navegacion es una barra horizontal
 * desplazable; desde 768px pasa a ser una columna lateral con el escudo del club al pie
 * (RNF01 / RNF02). El alcance institucional se resuelve por `idLiga`/`idClub`: la liga
 * usa marca neutra y el club muestra su escudo.
 */
export function AppLayout() {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const institution = resolveInstitution(user)
  const esClub = institution.kind === 'club'
  const items = navItemsFor(user.rol && isCanonicalRole(user.rol) ? [user.rol] : [])

  return (
    <div className={styles.shell}>
      <div className={styles.sidebar}>
        <header className={styles.header}>
          <span className={styles.brand}>
            {esClub ? (
              institution.nombre
            ) : (
              <>
                <InstitutionMark user={user} className={styles.brandIcon} decorative />
                <span>{institution.nombre}</span>
              </>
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

        <div className={styles.sidebarTools}>
          <ThemeToggle className={styles.themeToggle} buttonClassName={styles.themeToggleOption} />
        </div>

        {esClub && <InstitutionMark user={user} className={styles.logo} />}
      </div>

      <main className={styles.main}>
        <div className={styles.panel}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
