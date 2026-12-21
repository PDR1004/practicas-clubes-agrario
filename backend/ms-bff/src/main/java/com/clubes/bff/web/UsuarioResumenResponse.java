package com.clubes.bff.web;

/**
 * Item del listado de {@code GET /usuarios}. Espeja el DTO de {@code ms-backend} sin transformarlo.
 */
public record UsuarioResumenResponse(
        Integer idUsuario,
        String username,
        String email,
        String nombre,
        String apellido,
        String telefono,
        String dni,
        boolean activo,
        String rolVigente,
        Integer idLiga,
        Integer idClub,
        String nombreLiga,
        String nombreClub
) {
}
