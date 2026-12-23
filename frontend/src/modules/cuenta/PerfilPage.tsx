import { Link } from 'react-router-dom'
import { ChevronRight, Mail, Pencil, Phone } from 'lucide-react'
import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import { UserAvatar } from '../../core/auth/UserAvatar.tsx'
import { describirInstitucion } from '../../core/auth/authMe.ts'
import { obtenerNombreVisible } from '../../core/auth/userDisplay.ts'
import { CONFIGURACION_PATH, HOME_PATH } from '../../core/constants/navigation.ts'
import { etiquetaRol } from '../../core/models/role.ts'
import styles from './cuenta.module.css'

/**
 * Perfil de la persona autenticada: datos de lectura de `/auth/me` con acceso
 * directo a Configuracion para editar cuando exista el endpoint de autoservicio.
 */
export function PerfilPage() {
  const user = useCurrentUser()
  const nombreVisible = obtenerNombreVisible(user)
  const rolLegible = etiquetaRol(user.rol)
  const institucion = describirInstitucion(user)
  const email = user.email?.trim() || 'Sin email registrado'
  const telefono = user.telefono?.trim() || 'Sin teléfono registrado'

  return (
    <section className={styles.page} aria-labelledby="perfil-titulo">
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <ol className={styles.breadcrumbList}>
          <li className={styles.breadcrumbItem}>
            <Link to={HOME_PATH} className={styles.breadcrumbLink}>
              Inicio
            </Link>
            <span className={styles.breadcrumbSeparator} aria-hidden="true">
              <ChevronRight size={14} />
            </span>
          </li>
          <li className={styles.breadcrumbItem}>
            <span className={styles.breadcrumbCurrent} aria-current="page">
              Perfil
            </span>
          </li>
        </ol>
      </nav>

      <header className={styles.pageHeader}>
        <h1 id="perfil-titulo">Perfil</h1>
        <p className={styles.subtitle}>Visualizá y gestioná la información de tu cuenta.</p>
      </header>

      <article className={styles.profileCard} aria-label="Información del perfil">
        <div className={styles.profileBanner} aria-hidden="true" />
        <div className={styles.profileBody}>
          <div className={styles.profileTop}>
            <div className={styles.profileIdentity}>
              <div className={styles.avatarOverlap}>
                <UserAvatar user={user} size="lg" />
              </div>
              <div className={styles.identityText}>
                <h2 className={styles.profileName}>{nombreVisible}</h2>
                <span className={styles.roleBadge}>{rolLegible}</span>
                <p className={styles.institution}>{institucion}</p>
              </div>
            </div>
            <Link to={CONFIGURACION_PATH} className={styles.editButton}>
              <Pencil size={16} aria-hidden="true" />
              <span>Editar perfil</span>
            </Link>
          </div>
        </div>

        <dl className={styles.profileFooter}>
          <div className={styles.contactItem}>
            <dt className={styles.contactLabel}>
              <Mail size={16} aria-hidden="true" />
              <span>Email</span>
            </dt>
            <dd className={styles.contactValue}>{email}</dd>
          </div>
          <div className={styles.contactItem}>
            <dt className={styles.contactLabel}>
              <Phone size={16} aria-hidden="true" />
              <span>Teléfono</span>
            </dt>
            <dd className={styles.contactValue}>{telefono}</dd>
          </div>
        </dl>
      </article>
    </section>
  )
}
