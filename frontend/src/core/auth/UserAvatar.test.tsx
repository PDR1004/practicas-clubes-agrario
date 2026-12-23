import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { UserAvatar } from './UserAvatar.tsx'

const usuario = {
  nombre: 'Administrador',
  apellido: 'Club',
  username: 'admin-club',
  idUsuario: 3,
}

describe('UserAvatar', () => {
  it('expone role img con nombre accesible, iniciales y title opcional', () => {
    render(<UserAvatar user={usuario} title="Administrador Club · Admin de Club" />)

    const avatar = screen.getByRole('img', { name: 'Avatar de Administrador Club' })
    expect(avatar).toHaveTextContent('AC')
    expect(avatar).toHaveAttribute('title', 'Administrador Club · Admin de Club')
  })

  it('acepta tamano configurable y className sin duplicar markup', () => {
    const { rerender } = render(<UserAvatar user={usuario} size="sm" className="mi-avatar" />)
    const sm = screen.getByRole('img', { name: 'Avatar de Administrador Club' })
    expect(sm).toHaveClass('mi-avatar')
    expect(sm.className).toMatch(/sm/)

    rerender(<UserAvatar user={usuario} size="lg" className="mi-avatar" />)
    const lg = screen.getByRole('img', { name: 'Avatar de Administrador Club' })
    expect(lg).toHaveClass('mi-avatar')
    expect(lg.className).toMatch(/lg/)
    expect(lg.className).not.toMatch(/sm/)
  })

  it('usa fallbacks cuando faltan nombre y apellido', () => {
    render(<UserAvatar user={{ username: 'ana.lopez' }} size="md" />)

    const avatar = screen.getByRole('img', { name: 'Avatar de ana.lopez' })
    expect(avatar).toHaveTextContent('AL')
  })
})
