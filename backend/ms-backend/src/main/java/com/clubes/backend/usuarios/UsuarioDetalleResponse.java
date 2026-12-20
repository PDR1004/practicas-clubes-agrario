package com.clubes.backend.usuarios;

import java.util.List;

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
        List<RolHistorialResponse> historialRoles,
        List<CategoriaAsignadaResponse> categorias
) {
}
