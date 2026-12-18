import { baseApi } from '../api/client.ts'

/**
 * Respuesta de `GET /api/auth/me` (docs/API-CONTRATO.md §5.2).
 *
 * `rol` es el rol canonico vigente en `usuario_rol` (puede ser null);
 * `idLiga` / `idClub` es el alcance resuelto del tenant (exactamente uno no nulo).
 */
export type AuthMeResponse = {
  idUsuario: number
  username: string | null
  nombre: string | null
  apellido: string | null
  email: string | null
  rol: string | null
  idLiga: number | null
  idClub: number | null
  activo: boolean
}

/**
 * Usuario autenticado en la sesion actual. Usa `baseApi` (Bearer + refresh) y deja
 * que los errores salgan como `ApiError` con el envelope del BFF.
 */
export async function fetchAuthMe(): Promise<AuthMeResponse> {
  const response = await baseApi.get<AuthMeResponse>('/auth/me')
  return response.data
}
