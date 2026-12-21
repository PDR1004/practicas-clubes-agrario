import type { Role } from '../../core/models/role.ts'

export type UsuarioResumen = {
  idUsuario: number
  username: string | null
  email: string | null
  nombre: string | null
  apellido: string | null
  telefono: string | null
  dni: string | null
  activo: boolean
  rolVigente: string | null
  idLiga: number | null
  idClub: number | null
  nombreLiga: string | null
  nombreClub: string | null
}

export type RolHistorial = {
  rol: string
  fechaInicio: string | null
  fechaFin: string | null
}

export type CategoriaAsignada = {
  idClubTemporadaCategoria: number
  idTemporada: number | null
  anioTemporada: number | null
  temporadaActiva: boolean
  idCategoria: number | null
  categoria: string | null
  activa: boolean
  rolEnCategoria: string | null
}

export type CategoriaDisponible = {
  idClubTemporadaCategoria: number
  idTemporada: number | null
  anioTemporada: number | null
  temporadaActiva: boolean
  idCategoria: number | null
  categoria: string | null
  activa: boolean
}

export type CategoriasUsuario = {
  idUsuario: number
  rolVigente: string | null
  asignadas: CategoriaAsignada[]
  disponibles: CategoriaDisponible[]
}

export type UsuarioDetalle = {
  idUsuario: number
  username: string | null
  email: string | null
  nombre: string | null
  apellido: string | null
  telefono: string | null
  dni: string | null
  activo: boolean
  rolVigente: string | null
  idLiga: number | null
  idClub: number | null
  nombreLiga: string | null
  nombreClub: string | null
  historialRoles: RolHistorial[]
  categorias: CategoriaAsignada[]
}

export type UsuarioFiltros = {
  rol?: Role | ''
  activo?: boolean
  q?: string
}

export type CrearUsuarioPayload = {
  username: string
  email: string
  nombre: string
  apellido: string
  telefono?: string
  dni?: string
  passwordInicial: string
  rol: Role
  idClub?: number
  idLiga?: number
}

export type ActualizarUsuarioPayload = {
  username?: string
  email?: string
  nombre?: string
  apellido?: string
  telefono?: string
  dni?: string
  activo?: boolean
}

export type CategoriaAsignacionPayload = {
  idClubTemporadaCategoria: number
}

export type AsignarCategoriasPayload = {
  categorias: CategoriaAsignacionPayload[]
}

export type CreacionUsuarioLocationState = {
  creado?: boolean
  rol?: string
}
