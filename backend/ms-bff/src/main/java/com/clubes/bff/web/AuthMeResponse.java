package com.clubes.bff.web;

/**
 * Respuesta de {@code GET /auth/me}: usuario autenticado, rol vigente y alcance resuelto.
 *
 * <p>Espeja la respuesta de {@code ms-backend} ({@code /backend/auth/me}) sin transformarla.
 * Contrato: {@code docs/API-CONTRATO.md} §5.2.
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
