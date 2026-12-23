import { Landmark } from 'lucide-react'
import logoClubUrl from '../../assets/logo-club.jpg'
import logoLigaUrl from '../../assets/logo-liga.png'
import type { AuthMeResponse } from '../auth/authMe.ts'

export type InstitutionScope =
  | { kind: 'liga'; nombre: string }
  | { kind: 'club'; nombre: string }
  | { kind: 'ninguna'; nombre: string }

type InstitutionUser = Pick<
  AuthMeResponse,
  'idLiga' | 'idClub' | 'nombreLiga' | 'nombreClub'
>

/**
 * Resuelve el alcance institucional exclusivamente desde `idLiga`/`idClub`,
 * nunca desde el nombre del rol. Un alcance invalido (ambos nulos o ambos
 * presentes) cae en `ninguna` sin exponer IDs internos.
 */
export function resolveInstitution(user: InstitutionUser): InstitutionScope {
  if (user.idLiga !== null && user.idClub === null) {
    return { kind: 'liga', nombre: user.nombreLiga?.trim() || 'Gestión de Liga' }
  }
  if (user.idClub !== null && user.idLiga === null) {
    return { kind: 'club', nombre: user.nombreClub?.trim() || 'Club' }
  }
  return { kind: 'ninguna', nombre: 'Sin institución' }
}

type InstitutionMarkProps = {
  user: InstitutionUser
  className?: string
  decorative?: boolean
}

/**
 * Marca visual del alcance institucional reutilizable en sidebar, header,
 * dashboard y reportes.
 *
 * Hoy el escudo del club y el logo de la liga salen de assets locales y el
 * contrato de `/auth/me` no incluye logo por institucion. A futuro se podria
 * sumar un `logoUrl` opcional al contrato sin romper la compatibilidad;
 * mientras tanto este componente resuelve el asset local por alcance y el
 * fallback neutro para instituciones no validas.
 */
export function InstitutionMark({ user, className, decorative = false }: InstitutionMarkProps) {
  const institution = resolveInstitution(user)

  if (institution.kind === 'club') {
    return (
      <img
        src={logoClubUrl}
        alt={decorative ? '' : `Escudo de ${institution.nombre}`}
        className={className}
      />
    )
  }

  if (institution.kind === 'liga') {
    return (
      <img
        src={logoLigaUrl}
        alt={decorative ? '' : `Logo de ${institution.nombre}`}
        className={className}
      />
    )
  }

  return <Landmark className={className} aria-hidden="true" />
}
