package com.clubes.bff.web;

import java.util.List;

/**
 * Detalle de usuario de {@code GET /usuarios/{id}}, con historial de roles y categorias asignadas.
 */
public record UsuarioDetalleResponse(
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
        String nombreClub,
        List<RolHistorialResponse> historialRoles,
        List<CategoriaAsignadaResponse> categorias
) {
}
