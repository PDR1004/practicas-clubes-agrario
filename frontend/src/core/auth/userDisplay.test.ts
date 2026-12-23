import { describe, expect, it } from 'vitest'
import { obtenerIniciales, obtenerNombreVisible } from './userDisplay.ts'

describe('obtenerIniciales', () => {
  it('usa la inicial de nombre y apellido cuando estan presentes', () => {
    expect(obtenerIniciales({ nombre: 'Ana', apellido: 'López' })).toBe('AL')
    expect(obtenerIniciales({ nombre: '  ana  ', apellido: '  lopez ' })).toBe('AL')
  })

  it('aplica fallbacks a palabras del nombre, username, id o signo de pregunta', () => {
    expect(obtenerIniciales({ nombre: 'Ana María', apellido: null })).toBe('AM')
    expect(obtenerIniciales({ nombre: null, apellido: 'López' })).toBe('L')
    expect(obtenerIniciales({ nombre: null, apellido: null, username: 'ana.lopez' })).toBe('AL')
    expect(obtenerIniciales({ nombre: null, apellido: null, username: 'mari' })).toBe('MA')
    expect(
      obtenerIniciales({ nombre: null, apellido: null, username: null, idUsuario: 7 }),
    ).toBe('7')
    expect(
      obtenerIniciales({ nombre: null, apellido: null, username: null, idUsuario: null }),
    ).toBe('?')
  })
})

describe('obtenerNombreVisible', () => {
  it('concatena nombre y apellido con espacios normalizados', () => {
    expect(obtenerNombreVisible({ nombre: ' Ana ', apellido: ' López ' })).toBe('Ana López')
    expect(obtenerNombreVisible({ nombre: 'Ana', apellido: null })).toBe('Ana')
  })

  it('cae al username y luego a Usuario', () => {
    expect(
      obtenerNombreVisible({ nombre: null, apellido: null, username: 'ana.lopez' }),
    ).toBe('ana.lopez')
    expect(obtenerNombreVisible({ nombre: '   ', apellido: null, username: '   ' })).toBe(
      'Usuario',
    )
  })
})
