import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Breadcrumb } from './Breadcrumb.tsx'

describe('Breadcrumb', () => {
  it('renderiza enlaces intermedios y el ultimo segmento como actual', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'Usuarios', to: '/usuarios' },
            { label: 'Nuevo usuario' },
          ]}
        />
      </MemoryRouter>,
    )

    const navegacion = screen.getByRole('navigation', { name: 'Breadcrumb' })
    const usuarios = within(navegacion).getByRole('link', { name: 'Usuarios' })
    expect(usuarios).toHaveAttribute('href', '/usuarios')
    expect(within(navegacion).getByText('Nuevo usuario')).toHaveAttribute('aria-current', 'page')
    expect(within(navegacion).queryByRole('link', { name: 'Nuevo usuario' })).not.toBeInTheDocument()
  })

  it('muestra un separador por cada salto entre segmentos', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'Inicio', to: '/' },
            { label: 'Usuarios', to: '/usuarios' },
            { label: 'Detalle de usuario' },
          ]}
        />
      </MemoryRouter>,
    )

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]).getByText('Inicio')).toHaveAttribute('href', '/')
    expect(within(items[1]).getByText('Usuarios')).toHaveAttribute('href', '/usuarios')
    expect(within(items[2]).getByText('Detalle de usuario')).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(items[0].querySelectorAll('span[aria-hidden="true"]')).toHaveLength(1)
    expect(items[1].querySelectorAll('span[aria-hidden="true"]')).toHaveLength(1)
    expect(items[2].querySelectorAll('span[aria-hidden="true"]')).toHaveLength(0)
  })
})
