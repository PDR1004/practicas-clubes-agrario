package com.clubes.backend.usuarios;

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
