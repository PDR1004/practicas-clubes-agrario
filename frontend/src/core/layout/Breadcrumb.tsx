import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import styles from './Breadcrumb.module.css'

export type BreadcrumbItem = {
  label: string
  to?: string
}

type BreadcrumbProps = {
  items: readonly BreadcrumbItem[]
  ariaLabel?: string
}

/**
 * Breadcrumb consistente para las vistas internas: separadores discretos,
 * enlaces secundarios sin subrayado permanente y el ultimo segmento activo.
 */
export function Breadcrumb({ items, ariaLabel = 'Breadcrumb' }: BreadcrumbProps) {
  return (
    <nav className={styles.breadcrumb} aria-label={ariaLabel}>
      <ol className={styles.breadcrumbList}>
        {items.map((item, indice) => {
          const esActual = indice === items.length - 1
          return (
            <li key={`${item.label}-${indice}`} className={styles.breadcrumbItem}>
              {esActual ? (
                <span className={styles.breadcrumbCurrent} aria-current="page">
                  {item.label}
                </span>
              ) : item.to ? (
                <Link to={item.to} className={styles.breadcrumbLink}>
                  {item.label}
                </Link>
              ) : (
                <span className={styles.breadcrumbLink}>{item.label}</span>
              )}
              {!esActual ? (
                <span className={styles.breadcrumbSeparator} aria-hidden="true">
                  <ChevronRight size={14} />
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
