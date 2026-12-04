import { describe, expect, it } from 'vitest'
import { env, requiredEnv } from './env.ts'

describe('requiredEnv', () => {
  it('devuelve el valor cuando existe', () => {
    expect(requiredEnv('VITE_PRUEBA', 'un-valor')).toBe('un-valor')
  })

  it('falla con el nombre de la variable cuando no esta definida', () => {
    expect(() => requiredEnv('VITE_PRUEBA', undefined)).toThrow(/VITE_PRUEBA/)
  })

  it('falla cuando el valor es una cadena vacia', () => {
    expect(() => requiredEnv('VITE_PRUEBA', '')).toThrow(/VITE_PRUEBA/)
  })
})

describe('env', () => {
  it('expone los valores inyectados por Vite', () => {
    expect(env).toEqual({
      keycloakUrl: 'https://clubes.local/auth',
      keycloakRealm: 'clubes',
      keycloakClientId: 'clubes-fe',
      apiBaseUrl: '/api',
    })
  })
})
