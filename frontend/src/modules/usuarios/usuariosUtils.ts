import { ApiError } from '../../core/models/api-error.ts'
import { CANONICAL_ROLES, type Role } from '../../core/models/role.ts'
import type {
  ActualizarUsuarioPayload,
  CategoriaAsignada,
  CategoriaDisponible,
  CategoriasUsuario,
  UsuarioDetalle,
} from './types.ts'

export const CLUB_ROLES: readonly Role[] = ['ADMIN_CLUB', 'TESORERO', 'DELEGADO', 'ENTRENADOR']
export const CATEGORY_ROLES: readonly Role[] = ['DELEGADO', 'ENTRENADOR']

export const LONGITUDES_MAXIMAS = {
  username: 60,
  email: 150,
  nombre: 100,
  apellido: 100,
  telefono: 30,
  dni: 15,
} as const

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function usaCategorias(rol: string | null | undefined): boolean {
  return rol === 'DELEGADO' || rol === 'ENTRENADOR'
}

const ETIQUETAS_ROL: Record<string, string> = {
  SUPERADMIN: 'Superadmin',
  ADMIN_CLUB: 'Admin de Club',
  TESORERO: 'Tesorero',
  DELEGADO: 'Delegado',
  ENTRENADOR: 'Entrenador',
}

export function etiquetaRol(rol: string | null | undefined): string {
  const valor = rol?.trim()
  if (!valor) {
    return 'Sin rol vigente'
  }
  return ETIQUETAS_ROL[valor] ?? valor
}

export type AlcanceInstitucional = {
  idLiga: number | null
  idClub: number | null
  nombreLiga?: string | null
  nombreClub?: string | null
}

export function describirInstitucion(usuario: AlcanceInstitucional): string {
  if (usuario.idLiga !== null) {
    return usuario.nombreLiga?.trim() || 'Liga'
  }
  if (usuario.idClub !== null) {
    return usuario.nombreClub?.trim() || 'Club'
  }
  return 'Sin alcance'
}

export function rolesParaAlta(actorRol: string | null): Role[] {
  return CANONICAL_ROLES.filter((rol) => {
    if (actorRol === 'ADMIN_CLUB' && rol === 'SUPERADMIN') {
      return false
    }
    return true
  })
}

export function rolesParaCambio(
  usuario: Pick<UsuarioDetalle, 'rolVigente' | 'idLiga' | 'idClub'>,
  actorRol: string | null,
): Role[] {
  return CANONICAL_ROLES.filter((rol) => {
    if (rol === usuario.rolVigente) {
      return false
    }
    if (actorRol === 'ADMIN_CLUB' && rol === 'SUPERADMIN') {
      return false
    }
    if (usuario.idLiga !== null) {
      return rol === 'SUPERADMIN'
    }
    if (usuario.idClub !== null) {
      return CLUB_ROLES.includes(rol)
    }
    return true
  })
}

export function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null
  }
  const value = Number(trimmed)
  return Number.isSafeInteger(value) ? value : null
}

export function mensajeError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

export type DatosBasicosFormulario = {
  username: string
  email: string
  nombre: string
  apellido: string
  telefono: string
  dni: string
}

export function validarDatosBasicos(datos: DatosBasicosFormulario): Record<string, string> {
  const errores: Record<string, string> = {}
  const username = datos.username.trim()
  const email = datos.email.trim()
  const nombre = datos.nombre.trim()
  const apellido = datos.apellido.trim()
  const telefono = datos.telefono.trim()
  const dni = datos.dni.trim()

  if (!username) {
    errores.username = 'El username es obligatorio.'
  } else if (username.length > LONGITUDES_MAXIMAS.username) {
    errores.username = `El username no puede superar los ${LONGITUDES_MAXIMAS.username} caracteres.`
  }

  if (!email) {
    errores.email = 'El email es obligatorio.'
  } else if (email.length > LONGITUDES_MAXIMAS.email) {
    errores.email = `El email no puede superar los ${LONGITUDES_MAXIMAS.email} caracteres.`
  } else if (!EMAIL_PATTERN.test(email)) {
    errores.email = 'El email no tiene un formato válido.'
  }

  if (!nombre) {
    errores.nombre = 'El nombre es obligatorio.'
  } else if (nombre.length > LONGITUDES_MAXIMAS.nombre) {
    errores.nombre = `El nombre no puede superar los ${LONGITUDES_MAXIMAS.nombre} caracteres.`
  }

  if (!apellido) {
    errores.apellido = 'El apellido es obligatorio.'
  } else if (apellido.length > LONGITUDES_MAXIMAS.apellido) {
    errores.apellido = `El apellido no puede superar los ${LONGITUDES_MAXIMAS.apellido} caracteres.`
  }

  if (telefono.length > LONGITUDES_MAXIMAS.telefono) {
    errores.telefono = `El teléfono no puede superar los ${LONGITUDES_MAXIMAS.telefono} caracteres.`
  }

  if (dni.length > LONGITUDES_MAXIMAS.dni) {
    errores.dni = `El DNI no puede superar los ${LONGITUDES_MAXIMAS.dni} caracteres.`
  }

  return errores
}

export type EdicionUsuarioForm = {
  username: string
  email: string
  nombre: string
  apellido: string
  telefono: string
  dni: string
  activo: boolean
}

export function formEdicionDesdeDetalle(detalle: UsuarioDetalle): EdicionUsuarioForm {
  return {
    username: detalle.username ?? '',
    email: detalle.email ?? '',
    nombre: detalle.nombre ?? '',
    apellido: detalle.apellido ?? '',
    telefono: detalle.telefono ?? '',
    dni: detalle.dni ?? '',
    activo: detalle.activo,
  }
}

/**
 * Construye un PATCH parcial comparando contra la carga inicial del detalle.
 * Si telefono o dni se vacian, se envia "" para que el backend los normalice a null.
 */
export function construirCambiosUsuario(
  detalle: UsuarioDetalle,
  form: EdicionUsuarioForm,
): ActualizarUsuarioPayload {
  const payload: ActualizarUsuarioPayload = {}
  const base = formEdicionDesdeDetalle(detalle)

  const username = form.username.trim()
  if (username !== base.username.trim()) {
    payload.username = username
  }

  const email = form.email.trim()
  if (email !== base.email.trim()) {
    payload.email = email
  }

  const nombre = form.nombre.trim()
  if (nombre !== base.nombre.trim()) {
    payload.nombre = nombre
  }

  const apellido = form.apellido.trim()
  if (apellido !== base.apellido.trim()) {
    payload.apellido = apellido
  }

  const telefono = form.telefono.trim()
  if (telefono !== base.telefono.trim()) {
    payload.telefono = telefono
  }

  const dni = form.dni.trim()
  if (dni !== base.dni.trim()) {
    payload.dni = dni
  }

  if (form.activo !== detalle.activo) {
    payload.activo = form.activo
  }

  return payload
}

export type CategoriaOpcion = {
  idClubTemporadaCategoria: number
  idTemporada: number | null
  anioTemporada: number | null
  temporadaActiva: boolean
  idCategoria: number | null
  categoria: string | null
  activa: boolean
  rolEnCategoria: string | null
}

export function construirOpcionesCategorias(data: CategoriasUsuario): CategoriaOpcion[] {
  const opciones = new Map<number, CategoriaOpcion>()

  data.disponibles.forEach((disponible: CategoriaDisponible) => {
    opciones.set(disponible.idClubTemporadaCategoria, {
      ...disponible,
      rolEnCategoria: null,
    })
  })

  data.asignadas.forEach((asignada: CategoriaAsignada) => {
    const existente = opciones.get(asignada.idClubTemporadaCategoria)
    if (existente) {
      opciones.set(asignada.idClubTemporadaCategoria, {
        ...existente,
        rolEnCategoria: asignada.rolEnCategoria,
      })
    } else {
      opciones.set(asignada.idClubTemporadaCategoria, { ...asignada })
    }
  })

  return [...opciones.values()]
}

export function describirCategoria(categoria: CategoriaOpcion): string {
  const nombre = categoria.categoria ?? 'Sin categoría'
  const anio =
    categoria.anioTemporada !== null ? `Temporada ${categoria.anioTemporada}` : 'Temporada sin año'
  const estadoTemporada = categoria.temporadaActiva ? 'temporada activa' : 'temporada inactiva'
  const estadoCategoria = categoria.activa ? 'categoría activa' : 'categoría inactiva'
  const descripcion = `${nombre} · ${anio} (${estadoTemporada}) · ${estadoCategoria}`
  return categoria.rolEnCategoria
    ? `${descripcion} · Rol en categoría: ${etiquetaRol(categoria.rolEnCategoria)}`
    : descripcion
}
