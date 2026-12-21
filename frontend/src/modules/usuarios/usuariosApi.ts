import { baseApi } from '../../core/api/client.ts'
import type { Role } from '../../core/models/role.ts'
import type {
  ActualizarUsuarioPayload,
  CategoriasUsuario,
  CrearUsuarioPayload,
  UsuarioDetalle,
  UsuarioFiltros,
  UsuarioResumen,
} from './types.ts'

/**
 * Cliente del modulo de usuarios (docs/API-CONTRATO.md §5.2).
 * Usa `baseApi` para heredar la base publica /api, el Bearer con refresh y la
 * normalizacion de errores a ApiError.
 */
export async function fetchUsuarios(filtros: UsuarioFiltros = {}): Promise<UsuarioResumen[]> {
  const params: Record<string, string | boolean> = {}
  if (filtros.rol) {
    params.rol = filtros.rol
  }
  if (filtros.activo !== undefined) {
    params.activo = filtros.activo
  }
  const q = filtros.q?.trim()
  if (q) {
    params.q = q
  }

  const response = await baseApi.get<UsuarioResumen[]>('/usuarios', { params })
  return response.data
}

export async function crearUsuario(payload: CrearUsuarioPayload): Promise<UsuarioDetalle> {
  const response = await baseApi.post<UsuarioDetalle>('/usuarios', payload)
  return response.data
}

export async function fetchUsuario(id: number): Promise<UsuarioDetalle> {
  const response = await baseApi.get<UsuarioDetalle>(`/usuarios/${id}`)
  return response.data
}

export async function actualizarUsuario(
  id: number,
  payload: ActualizarUsuarioPayload,
): Promise<UsuarioDetalle> {
  const response = await baseApi.patch<UsuarioDetalle>(`/usuarios/${id}`, payload)
  return response.data
}

export async function cambiarRolUsuario(id: number, rol: Role): Promise<UsuarioDetalle> {
  const response = await baseApi.patch<UsuarioDetalle>(`/usuarios/${id}/rol`, { rol })
  return response.data
}

export async function fetchCategoriasUsuario(id: number): Promise<CategoriasUsuario> {
  const response = await baseApi.get<CategoriasUsuario>(`/usuarios/${id}/categorias`)
  return response.data
}

export async function asignarCategoriasUsuario(
  id: number,
  idsClubTemporadaCategoria: readonly number[],
): Promise<CategoriasUsuario> {
  const response = await baseApi.put<CategoriasUsuario>(`/usuarios/${id}/categorias`, {
    categorias: idsClubTemporadaCategoria.map((idClubTemporadaCategoria) => ({
      idClubTemporadaCategoria,
    })),
  })
  return response.data
}
