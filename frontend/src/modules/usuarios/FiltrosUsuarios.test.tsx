import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CANONICAL_ROLES } from '../../core/models/role.ts'
import {
  FiltrosUsuarios,
  FILTROS_INICIALES,
  type FiltrosFormulario,
} from './FiltrosUsuarios.tsx'

function renderFiltros(valores: FiltrosFormulario = { ...FILTROS_INICIALES }) {
  const onCambiarTexto = vi.fn()
  const onCambiarFiltro = vi.fn()
  const onLimpiar = vi.fn()

  const utils = render(
    <FiltrosUsuarios
      valores={valores}
      onCambiarTexto={onCambiarTexto}
      onCambiarFiltro={onCambiarFiltro}
      onLimpiar={onLimpiar}
    />,
  )

  return { ...utils, onCambiarTexto, onCambiarFiltro, onLimpiar }
}

describe('FiltrosUsuarios', () => {
  it('renderiza la busqueda y los controles compactos sin titulo Filtros ni boton Filtrar', () => {
    const { container } = renderFiltros()

    const buscar = screen.getByLabelText('Buscar')
    expect(buscar).toHaveAttribute('type', 'search')
    expect(buscar).toHaveAttribute('placeholder', 'Buscar por username, nombre o email...')
    expect(screen.getByLabelText('Rol')).toBeInTheDocument()
    expect(screen.getByLabelText('Estado')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Filtros' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Filtros' })).not.toBeInTheDocument()
    expect(container.querySelector('form')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument()
  })

  it('ofrece roles canonicos con etiquetas legibles y estados en singular con Todos como opcion vacia', () => {
    renderFiltros()

    const rol = screen.getByLabelText('Rol')
    expect(
      [...rol.querySelectorAll('option')].map((option) => [option.value, option.textContent]),
    ).toEqual([
      ['', 'Todos'],
      ['SUPERADMIN', 'Superadmin'],
      ['ADMIN_CLUB', 'Admin de Club'],
      ['TESORERO', 'Tesorero'],
      ['DELEGADO', 'Delegado'],
      ['ENTRENADOR', 'Entrenador'],
    ])
    expect([...rol.querySelectorAll('option')].map((option) => option.value)).toEqual([
      '',
      ...CANONICAL_ROLES,
    ])

    const estado = screen.getByLabelText('Estado')
    expect(
      [...estado.querySelectorAll('option')].map((option) => [option.value, option.textContent]),
    ).toEqual([
      ['', 'Todos'],
      ['true', 'Activo'],
      ['false', 'Inactivo'],
    ])
  })

  it('notifica cambios de texto, rol, estado y limpieza enviando valores tecnicos', () => {
    const { onCambiarTexto, onCambiarFiltro, onLimpiar } = renderFiltros({
      ...FILTROS_INICIALES,
      q: 'a',
    })

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'ana' } })
    expect(onCambiarTexto).toHaveBeenCalledWith('ana')

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DELEGADO' } })
    expect(onCambiarFiltro).toHaveBeenCalledWith({ rol: 'DELEGADO' })

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'true' } })
    expect(onCambiarFiltro).toHaveBeenCalledWith({ activo: 'true' })

    const limpiar = screen.getByRole('button', { name: 'Limpiar filtros' })
    fireEvent.click(limpiar)
    expect(onLimpiar).toHaveBeenCalledTimes(1)
  })

  it('muestra Limpiar filtros solo cuando hay texto crudo, rol o estado activo', () => {
    const { rerender, onCambiarTexto, onCambiarFiltro, onLimpiar } = renderFiltros()

    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument()

    rerender(
      <FiltrosUsuarios
        valores={{ ...FILTROS_INICIALES, q: '   ' }}
        onCambiarTexto={onCambiarTexto}
        onCambiarFiltro={onCambiarFiltro}
        onLimpiar={onLimpiar}
      />,
    )
    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toBeInTheDocument()

    rerender(
      <FiltrosUsuarios
        valores={{ ...FILTROS_INICIALES }}
        onCambiarTexto={onCambiarTexto}
        onCambiarFiltro={onCambiarFiltro}
        onLimpiar={onLimpiar}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument()

    rerender(
      <FiltrosUsuarios
        valores={{ ...FILTROS_INICIALES, rol: 'TESORERO' }}
        onCambiarTexto={onCambiarTexto}
        onCambiarFiltro={onCambiarFiltro}
        onLimpiar={onLimpiar}
      />,
    )
    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toBeInTheDocument()

    rerender(
      <FiltrosUsuarios
        valores={{ ...FILTROS_INICIALES, activo: 'false' }}
        onCambiarTexto={onCambiarTexto}
        onCambiarFiltro={onCambiarFiltro}
        onLimpiar={onLimpiar}
      />,
    )
    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toBeInTheDocument()
  })
})
