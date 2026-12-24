package com.clubes.backend.auth;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * Body de {@code PATCH /auth/me} para edicion parcial del perfil propio.
 *
 * <p>Solo estos cuatro campos son editables por el usuario autenticado; username, rol, alcance,
 * estado, DNI y keycloak_sub no forman parte del contrato y no se modifican desde este endpoint.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ActualizarPerfilRequest(
        String nombre,
        String apellido,
        String email,
        String telefono
) {
}
