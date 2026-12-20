package com.clubes.backend.usuarios;

public record ActualizarUsuarioRequest(
        String username,
        String email,
        String nombre,
        String apellido,
        String telefono,
        String dni,
        Boolean activo
) {
}
