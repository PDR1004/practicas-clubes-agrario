/** Roles canonicas del realm `clubes`. Espejo de KeycloakRealmRoleConverter del backend. */
export const CANONICAL_ROLES = [
  'SUPERADMIN',
  'ADMIN_CLUB',
  'TESORERO',
  'DELEGADO',
  'ENTRENADOR',
] as const

export type Role = (typeof CANONICAL_ROLES)[number]

export function isCanonicalRole(value: string): value is Role {
  return (CANONICAL_ROLES as readonly string[]).includes(value)
}

const ETIQUETAS_ROL: Record<string, string> = {
  SUPERADMIN: 'Superadmin',
  ADMIN_CLUB: 'Admin de Club',
  TESORERO: 'Tesorero',
  DELEGADO: 'Delegado',
  ENTRENADOR: 'Entrenador',
}

/** Etiqueta legible de un rol vigente; conserva el valor original si es desconocido. */
export function etiquetaRol(rol: string | null | undefined): string {
  const valor = rol?.trim()
  if (!valor) {
    return 'Sin rol vigente'
  }
  return ETIQUETAS_ROL[valor] ?? valor
}
