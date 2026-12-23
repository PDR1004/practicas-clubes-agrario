import { ClipboardList, CreditCard, FilePenLine, House, Shield, Trophy, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { CANONICAL_ROLES, type Role } from '../models/role.ts'

export type NavItem = {
  path: string
  label: string
  roles: readonly Role[]
  icon: LucideIcon
}

export const HOME_PATH = '/'
export const UNAUTHORIZED_PATH = '/unauthorized'
/** Rutas de cuenta: viven dentro del layout protegido pero no en el menu de modulos. */
export const PERFIL_PATH = '/perfil'
export const CONFIGURACION_PATH = '/configuracion'

/**
 * Navegacion derivada de la matriz de acceso (docs/API-CONTRATO.md §4).
 * Cada ruta se protege con los mismos roles que declara aca.
 * Iconos: lucide-react. Cada modulo puede reemplazar el suyo cuando exista la HU.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: HOME_PATH, label: 'Inicio', roles: CANONICAL_ROLES, icon: House },
  {
    path: '/padron',
    label: 'Padron',
    roles: ['ADMIN_CLUB', 'TESORERO', 'DELEGADO', 'ENTRENADOR'],
    icon: Users,
  },
  { path: '/fichajes', label: 'Fichajes', roles: ['ADMIN_CLUB', 'DELEGADO'], icon: FilePenLine },
  { path: '/cuotas', label: 'Cuotas', roles: ['ADMIN_CLUB', 'TESORERO'], icon: CreditCard },
  { path: '/partidos', label: 'Partidos', roles: ['SUPERADMIN', 'ADMIN_CLUB', 'DELEGADO'], icon: Trophy },
  {
    path: '/convocatorias',
    label: 'Convocatorias',
    roles: ['ADMIN_CLUB', 'DELEGADO', 'ENTRENADOR'],
    icon: ClipboardList,
  },
  { path: '/usuarios', label: 'Usuarios', roles: ['SUPERADMIN', 'ADMIN_CLUB'], icon: Shield },
]

export function navItemsFor(roles: readonly Role[]): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.some((role) => roles.includes(role)))
}
