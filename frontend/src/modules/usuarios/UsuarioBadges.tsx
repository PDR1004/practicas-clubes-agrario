import { etiquetaRol } from './usuariosUtils.ts'
import styles from './usuarios.module.css'

type EstadoBadgeProps = {
  activo: boolean
}

export function EstadoBadge({ activo }: EstadoBadgeProps) {
  return (
    <span
      className={`${styles.badge} ${
        activo ? styles.badgeEstadoActivo : styles.badgeEstadoInactivo
      }`}
    >
      {activo ? 'Activo' : 'Inactivo'}
    </span>
  )
}

type RolBadgeProps = {
  rol: string | null | undefined
}

export function RolBadge({ rol }: RolBadgeProps) {
  return <span className={`${styles.badge} ${styles.badgeRol}`}>{etiquetaRol(rol)}</span>
}
