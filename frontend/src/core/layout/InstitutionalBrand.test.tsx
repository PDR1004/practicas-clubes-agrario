import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { InstitutionMark, resolveInstitution } from './InstitutionalBrand.tsx'

const alcanceClub = {
  idLiga: null,
  idClub: 1,
  nombreLiga: null,
  nombreClub: 'Club Agrario Rocamora',
}

const alcanceLiga = {
  idLiga: 4,
  idClub: null,
  nombreLiga: 'Liga de Desarrollo',
  nombreClub: null,
}

describe('resolveInstitution', () => {
  it('resuelve liga por idLiga con nombre real o fallback', () => {
    expect(resolveInstitution(alcanceLiga)).toEqual({
      kind: 'liga',
      nombre: 'Liga de Desarrollo',
    })
    expect(
      resolveInstitution({ ...alcanceLiga, nombreLiga: '  Liga del Sur  ' }),
    ).toEqual({ kind: 'liga', nombre: 'Liga del Sur' })
    expect(resolveInstitution({ ...alcanceLiga, nombreLiga: '   ' })).toEqual({
      kind: 'liga',
      nombre: 'Gestión de Liga',
    })
    expect(resolveInstitution({ ...alcanceLiga, nombreLiga: null })).toEqual({
      kind: 'liga',
      nombre: 'Gestión de Liga',
    })
  })

  it('resuelve club por idClub con nombre real o fallback', () => {
    expect(resolveInstitution(alcanceClub)).toEqual({
      kind: 'club',
      nombre: 'Club Agrario Rocamora',
    })
    expect(
      resolveInstitution({ ...alcanceClub, nombreClub: '  Club Atlético  ' }),
    ).toEqual({ kind: 'club', nombre: 'Club Atlético' })
    expect(resolveInstitution({ ...alcanceClub, nombreClub: null })).toEqual({
      kind: 'club',
      nombre: 'Club',
    })
  })

  it('cae en ninguna cuando el alcance no es valido', () => {
    expect(
      resolveInstitution({
        idLiga: null,
        idClub: null,
        nombreLiga: null,
        nombreClub: null,
      }),
    ).toEqual({ kind: 'ninguna', nombre: 'Sin institución' })

    expect(
      resolveInstitution({
        idLiga: 4,
        idClub: 1,
        nombreLiga: 'Liga',
        nombreClub: 'Club',
      }),
    ).toEqual({ kind: 'ninguna', nombre: 'Sin institución' })
  })
})

describe('InstitutionMark', () => {
  it('muestra el logo local para liga con alt descriptivo o decorativo', () => {
    const { container, rerender } = render(
      <InstitutionMark user={alcanceLiga} className="marca" />,
    )

    const logo = screen.getByRole('img', { name: 'Logo de Liga de Desarrollo' })
    expect(logo).toHaveAttribute('src')
    expect(logo).toHaveClass('marca')
    expect(container.querySelector('svg')).toBeNull()

    rerender(<InstitutionMark user={alcanceLiga} decorative />)

    expect(container.querySelector('img')).toHaveAttribute('alt', '')
  })

  it('muestra el escudo del club con alt descriptivo o decorativo', () => {
    const { container, rerender } = render(<InstitutionMark user={alcanceClub} />)

    const escudo = screen.getByRole('img', { name: 'Escudo de Club Agrario Rocamora' })
    expect(escudo).toHaveAttribute('src')

    rerender(<InstitutionMark user={alcanceClub} decorative />)

    expect(container.querySelector('img')).toHaveAttribute('alt', '')
  })

  it('usa Landmark neutro cuando no hay alcance valido', () => {
    const { container } = render(
      <InstitutionMark
        user={{ idLiga: null, idClub: null, nombreLiga: null, nombreClub: null }}
      />,
    )

    expect(container.querySelector('svg')).not.toBeNull()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
