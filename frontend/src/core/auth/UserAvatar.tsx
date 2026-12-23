import { obtenerIniciales, obtenerNombreVisible, type UserDisplayData } from './userDisplay.ts'
import styles from './UserAvatar.module.css'

export type UserAvatarSize = 'sm' | 'md' | 'lg'

type UserAvatarProps = {
  user: UserDisplayData
  size?: UserAvatarSize
  className?: string
  title?: string
}

/**
 * Avatar circular con iniciales del usuario, reutilizable en sidebar, topbar y
 * vistas de cuenta. Expone `role="img"` con un nombre accesible legible.
 */
export function UserAvatar({ user, size = 'md', className, title }: UserAvatarProps) {
  const nombreVisible = obtenerNombreVisible(user)
  const iniciales = obtenerIniciales(user)
  const classes = [styles.avatar, styles[size], className].filter(Boolean).join(' ')

  return (
    <span
      className={classes}
      role="img"
      aria-label={`Avatar de ${nombreVisible}`}
      title={title}
    >
      {iniciales}
    </span>
  )
}
