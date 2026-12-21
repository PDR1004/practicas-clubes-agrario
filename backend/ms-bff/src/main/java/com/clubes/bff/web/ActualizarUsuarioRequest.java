package com.clubes.bff.web;

/**
 * Body de {@code PATCH /usuarios/{id}} para edicion parcial de datos y estado del usuario.
 */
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
