package com.clubes.backend.auth;

/**
 * Respuesta de {@code GET /auth/me}: usuario autenticado, rol vigente y alcance resuelto.
 *
 * <p>{@code rol} es el cargo vigente en {@code usuario_rol} ({@code fecha_fin IS NULL}); la autorizacion
 * de los endpoints sigue leyendo los roles del token ({@code docs/API-CONTRATO.md} §2.2).
 * {@code idLiga} e {@code idClub} son el alcance resuelto del tenant para el request: exactamente uno
 * no nulo ({@code ck_usuario_alcance}). {@code nombreLiga} y {@code nombreClub} son los nombres
 * institucionales del alcance (nullable segun corresponda).
 */
public record AuthMeResponse(
        Integer idUsuario,
        String username,
        String nombre,
        String apellido,
        String email,
        String telefono,
        String rol,
        Integer idLiga,
        Integer idClub,
        String nombreLiga,
        String nombreClub,
        boolean activo
) {
}
