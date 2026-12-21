package com.clubes.backend.usuarios;

public record CrearUsuarioRequest(
        String username,
        String email,
        String nombre,
        String apellido,
        String telefono,
        String dni,
        String passwordInicial,
        String rol,
        Integer idClub,
        Integer idLiga
) {
}
