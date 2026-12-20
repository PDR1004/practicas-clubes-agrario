package com.clubes.backend.keycloak;

/**
 * Representacion de identidad de un usuario del realm, tal como la expone la Admin API de Keycloak.
 * Es la fuente de verdad para proyectar los datos de identidad en {@code clubes_db.usuario}.
 */
public record KeycloakUserProfile(
        String id,
        String username,
        String email,
        String firstName,
        String lastName
) {
}
