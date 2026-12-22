import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_THEME,
  THEME_ACTIVE_HINT_KEY,
  ThemeProvider,
  themeStorageKey,
  useTheme,
} from './ThemeContext.tsx'

function wrapperFor(userKey: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <ThemeProvider userKey={userKey}>{children}</ThemeProvider>
  }
}

function resetThemeEnvironment() {
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('color-scheme')
}

describe('ThemeContext', () => {
  beforeEach(() => {
    resetThemeEnvironment()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetThemeEnvironment()
  })

  it('usa dark por defecto, lo aplica al documento y actualiza el hint anti-FOUC', () => {
    const { result } = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })

    expect(DEFAULT_THEME).toBe('dark')
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('ana'))).toBe('dark')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('dark')
  })

  it('cambia a light y a dark actualizando documento, preferencia por usuario y hint', () => {
    const { result } = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })

    act(() => {
      result.current.setTheme('light')
    })

    expect(result.current.theme).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(window.localStorage.getItem(themeStorageKey('ana'))).toBe('light')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('light')

    act(() => {
      result.current.toggleTheme()
    })

    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('ana'))).toBe('dark')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('dark')
  })

  it('restaura la preferencia guardada al recargar con el mismo usuario', () => {
    const primera = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })
    act(() => {
      primera.result.current.setTheme('light')
    })
    primera.unmount()

    const recarga = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })

    expect(recarga.result.current.theme).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('al cambiar de usuario sin preferencia vuelve a dark y no hereda el tema anterior', () => {
    const primera = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })
    act(() => {
      primera.result.current.setTheme('light')
    })
    primera.unmount()

    const segundo = renderHook(() => useTheme(), { wrapper: wrapperFor('bob') })

    expect(segundo.result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('bob'))).toBe('dark')
    expect(window.localStorage.getItem(THEME_ACTIVE_HINT_KEY)).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('ana'))).toBe('light')
  })

  it('ignora un valor invalido en localStorage y cae en dark', () => {
    window.localStorage.setItem(themeStorageKey('ana'), 'neon')

    const { result } = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })

    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(themeStorageKey('ana'))).toBe('dark')
  })

  it('sigue funcionando si localStorage esta bloqueado', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage bloqueado')
    })

    const { result } = renderHook(() => useTheme(), { wrapper: wrapperFor('ana') })

    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('useTheme fuera del provider lanza un error claro', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useTheme())).toThrow(
      'useTheme debe usarse dentro de ThemeProvider',
    )
  })
})
