import { Link } from 'react-router-dom'
import { Calendar, ChevronDown, MoreHorizontal } from 'lucide-react'
import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import { describirInstitucion, type AuthMeResponse } from '../../core/auth/authMe.ts'
import { navItemsFor } from '../../core/constants/navigation.ts'
import { etiquetaRol, isCanonicalRole } from '../../core/models/role.ts'
import {
  CLUB_DASHBOARD_PREVIEW_METRICS,
  type ClubDashboardPreviewMetric,
} from './clubDashboardPreview.ts'
import styles from './HomePage.module.css'

function LeagueHome({ user }: { user: AuthMeResponse }) {
  const nombreCompleto = [user.nombre, user.apellido].filter(Boolean).join(' ')

  return (
    <section>
      <h1>Inicio</h1>
      <p>
        {nombreCompleto}
        {user.username ? ` (${user.username})` : ''}
      </p>
      <p>Rol vigente: {etiquetaRol(user.rol)}</p>
      <p>Institución: {describirInstitucion(user)}</p>
    </section>
  )
}

function ClubHome({ user }: { user: AuthMeResponse }) {
  const roles = user.rol && isCanonicalRole(user.rol) ? [user.rol] : []
  const allowedPaths = new Set(navItemsFor(roles).map((item) => item.path))

  const renderKpiAction = (metric: ClubDashboardPreviewMetric) => {
    if (metric.actionPath && allowedPaths.has(metric.actionPath)) {
      return (
        <Link
          to={metric.actionPath}
          className={styles.kpiAction}
          aria-label={`Abrir ${metric.title}`}
          title={`Ir a ${metric.title}`}
        >
          <MoreHorizontal size={18} aria-hidden="true" />
        </Link>
      )
    }

    return (
      <button
        type="button"
        className={`${styles.kpiAction} ${styles.kpiActionInactive}`}
        aria-disabled="true"
        aria-label={`${metric.title}: Disponible al conectar datos reales`}
        title="Disponible al conectar datos reales"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
    )
  }

  return (
    <section className={styles.clubPage} aria-labelledby="inicio-titulo">
      <header className={styles.header}>
        <div className={styles.headerText}>
          <h1 id="inicio-titulo">Inicio</h1>
          <p className={styles.subtitle}>Resumen general de la institución</p>
        </div>
        <span className={styles.previewBadge}>Ejemplo visual</span>
      </header>

      <div className={styles.periodRow}>
        <span className={styles.seasonLabel}>Temporada 2026</span>
        <button
          type="button"
          className={styles.periodButton}
          aria-disabled="true"
          aria-label="Período: Esta temporada (disponible al conectar datos reales)"
          title="Disponible al conectar datos reales"
        >
          <Calendar size={16} aria-hidden="true" />
          <span>Esta temporada</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.kpiGrid}>
        {CLUB_DASHBOARD_PREVIEW_METRICS.map((metric) => {
          const Icon = metric.icon
          return (
            <article
              key={metric.id}
              className={styles.kpiCard}
              aria-labelledby={`kpi-${metric.id}`}
            >
              <div className={styles.kpiTop}>
                <span className={styles.kpiIcon}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                {renderKpiAction(metric)}
              </div>
              <p className={`${styles.kpiValue} font-mono`}>{metric.value}</p>
              <h2 id={`kpi-${metric.id}`} className={styles.kpiTitle}>
                {metric.title}
              </h2>
              <p className={styles.kpiSubtitle}>{metric.subtitle}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Inicio (HU14): muestra la identidad del usuario autenticado para Liga, y un
 * resumen KPI demostrativo para usuarios con alcance de Club.
 */
export function HomePage() {
  const user = useCurrentUser()

  if (user.idClub !== null) {
    return <ClubHome user={user} />
  }

  return <LeagueHome user={user} />
}
