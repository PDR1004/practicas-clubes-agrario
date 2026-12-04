import { CANONICAL_ROLES, type Role } from '../models/role.ts'

export type NavItem = {
  path: string
  label: string
  roles: readonly Role[]
}

export const HOME_PATH = '/'
export const UNAUTHORIZED_PATH = '/unauthorized'

/**
 * Navegacion derivada de la matriz de acceso (docs/API-CONTRATO.md §4).
 * Cada ruta se protege con los mismos roles que declara aca.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: HOME_PATH, label: 'Inicio', roles: CANONICAL_ROLES },
  { path: '/padron', label: 'Padron', roles: CANONICAL_ROLES },
  { path: '/fichajes', label: 'Fichajes', roles: ['SUPERADMIN', 'ADMIN_CLUB', 'DELEGADO'] },
  { path: '/cuotas', label: 'Cuotas', roles: ['SUPERADMIN', 'ADMIN_CLUB', 'TESORERO'] },
  { path: '/partidos', label: 'Partidos', roles: ['SUPERADMIN', 'ADMIN_CLUB', 'DELEGADO'] },
  {
    path: '/convocatorias',
    label: 'Convocatorias',
    roles: ['SUPERADMIN', 'ADMIN_CLUB', 'DELEGADO', 'ENTRENADOR'],
  },
  { path: '/usuarios', label: 'Usuarios', roles: ['SUPERADMIN', 'ADMIN_CLUB'] },
]

export function navItemsFor(roles: readonly Role[]): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.some((role) => roles.includes(role)))
}
