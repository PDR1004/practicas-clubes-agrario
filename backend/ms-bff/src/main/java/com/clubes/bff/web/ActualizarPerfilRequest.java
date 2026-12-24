package com.clubes.bff.web;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * Body de {@code PATCH /auth/me} para edicion parcial del perfil propio.
 *
 * <p>Solo estos cuatro campos se reenvian a {@code ms-backend}; cualquier otro campo del JSON
 * (rol, activo, alcance, username, etc.) se ignora en el BFF.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ActualizarPerfilRequest(
        String nombre,
        String apellido,
        String email,
        String telefono
) {
}
