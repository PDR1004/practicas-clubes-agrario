export type UserDisplayData = {
  nombre?: string | null
  apellido?: string | null
  username?: string | null
  idUsuario?: number | null
}

function inicialDe(value: string): string {
  return Array.from(value.trim())[0]?.toUpperCase() ?? ''
}

/**
 * Iniciales para avatares a partir de nombre/apellido.
 * Si faltan, cae al username, al id o a `?` para no dejar el avatar vacio.
 */
export function obtenerIniciales(user: UserDisplayData): string {
  const nombre = user.nombre?.trim()
  const apellido = user.apellido?.trim()

  if (nombre || apellido) {
    if (nombre && apellido) {
      return `${inicialDe(nombre)}${inicialDe(apellido)}`
    }
    const palabras = (nombre ?? apellido ?? '').split(/\s+/).filter(Boolean)
    if (palabras.length > 1) {
      return `${inicialDe(palabras[0])}${inicialDe(palabras[palabras.length - 1])}`
    }
    return inicialDe(palabras[0] ?? '') || '?'
  }

  const username = user.username?.trim()
  if (username) {
    const partes = username.split(/[\s._-]+/).filter(Boolean)
    if (partes.length > 1) {
      return `${inicialDe(partes[0])}${inicialDe(partes[1])}`
    }
    const alfanumerico = username.replace(/[^a-zA-Z0-9]/g, '')
    return alfanumerico.slice(0, 2).toUpperCase() || '?'
  }

  if (user.idUsuario !== null && user.idUsuario !== undefined) {
    return String(user.idUsuario).slice(0, 2)
  }
  return '?'
}

/** Nombre visible de la persona: nombre + apellido, con fallbacks a username o `Usuario`. */
export function obtenerNombreVisible(user: UserDisplayData): string {
  const nombreCompleto = [user.nombre, user.apellido]
    .map((parte) => parte?.trim())
    .filter(Boolean)
    .join(' ')
  return nombreCompleto || user.username?.trim() || 'Usuario'
}
