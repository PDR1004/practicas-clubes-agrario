import { baseApi } from '../api/client.ts'

/**
 * Respuesta de `GET /api/auth/me` (docs/API-CONTRATO.md §5.2).
 *
 * `rol` es el rol canonico vigente en `usuario_rol` (puede ser null);
 * `idLiga` / `idClub` es el alcance resuelto del tenant (exactamente uno no nulo)
 * y `nombreLiga` / `nombreClub` son los nombres institucionales de ese alcance.
 */
export type AuthMeResponse = {
  idUsuario: number
  username: string | null
  nombre: string | null
  apellido: string | null
  email: string | null
  telefono?: string | null
  rol: string | null
  idLiga: number | null
  idClub: number | null
  nombreLiga: string | null
  nombreClub: string | null
  activo: boolean
}

export type ActualizarPerfilPayload = {
  nombre?: string
  apellido?: string
  email?: string
  telefono?: string
}

export type AlcanceInstitucional = {
  idLiga: number | null
  idClub: number | null
  nombreLiga?: string | null
  nombreClub?: string | null
}

/** Nombre legible del alcance institucional; nunca expone IDs internos. */
export function describirInstitucion(usuario: AlcanceInstitucional): string {
  if (usuario.idLiga !== null) {
    return usuario.nombreLiga?.trim() || 'Liga'
  }
  if (usuario.idClub !== null) {
    return usuario.nombreClub?.trim() || 'Club'
  }
  return 'Sin alcance'
}

/**
 * Usuario autenticado en la sesion actual. Usa `baseApi` (Bearer + refresh) y deja
 * que los errores salgan como `ApiError` con el envelope del BFF.
 */
export async function fetchAuthMe(): Promise<AuthMeResponse> {
  const response = await baseApi.get<AuthMeResponse>('/auth/me')
  return response.data
}

/**
 * Actualiza parcialmente el perfil del usuario autenticado (`PATCH /api/auth/me`).
 * Un telefono vacio ("") limpia el numero en el backend.
 */
export async function actualizarPerfil(
  payload: ActualizarPerfilPayload,
): Promise<AuthMeResponse> {
  const response = await baseApi.patch<AuthMeResponse>('/auth/me', payload)
  return response.data
}
