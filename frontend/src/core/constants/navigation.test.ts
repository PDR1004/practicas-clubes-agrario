import { describe, expect, it } from 'vitest'
import { CANONICAL_ROLES } from '../models/role.ts'
import { NAV_ITEMS, navItemsFor } from './navigation.ts'

const rolesPorModulo = Object.fromEntries(
  NAV_ITEMS.map((item) => [item.label, [...item.roles]]),
)

describe('NAV_ITEMS', () => {
  it('declara la matriz exacta de roles permitidos por modulo', () => {
    expect(rolesPorModulo).toEqual({
      Inicio: [...CANONICAL_ROLES],
      Padrón: ['ADMIN_CLUB', 'TESORERO', 'DELEGADO', 'ENTRENADOR'],
      Fichajes: ['ADMIN_CLUB', 'DELEGADO'],
      Cuotas: ['ADMIN_CLUB', 'TESORERO'],
      Partidos: ['SUPERADMIN', 'ADMIN_CLUB', 'DELEGADO'],
      Convocatorias: ['ADMIN_CLUB', 'DELEGADO', 'ENTRENADOR'],
      Usuarios: ['SUPERADMIN', 'ADMIN_CLUB'],
    })
  })

  it('SUPERADMIN solo ve Inicio, Partidos y Usuarios', () => {
    expect(navItemsFor(['SUPERADMIN']).map((item) => item.label)).toEqual([
      'Inicio',
      'Partidos',
      'Usuarios',
    ])
  })

  it('ADMIN_CLUB ve los 7 modulos', () => {
    expect(navItemsFor(['ADMIN_CLUB'])).toHaveLength(7)
  })

  it('conserva la visibilidad de los roles de club', () => {
    expect(navItemsFor(['TESORERO']).map((item) => item.label)).toEqual([
      'Inicio',
      'Padrón',
      'Cuotas',
    ])
    expect(navItemsFor(['DELEGADO']).map((item) => item.label)).toEqual([
      'Inicio',
      'Padrón',
      'Fichajes',
      'Partidos',
      'Convocatorias',
    ])
    expect(navItemsFor(['ENTRENADOR']).map((item) => item.label)).toEqual([
      'Inicio',
      'Padrón',
      'Convocatorias',
    ])
  })

  it('sin roles vigentes no muestra modulos', () => {
    expect(navItemsFor([])).toEqual([])
  })
})
