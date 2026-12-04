package com.clubes.backend.keycloak;

public record KeycloakCreateUserCommand(
        String username,
        String email,
        String firstName,
        String lastName,
        String initialPassword,
        Integer idLiga,
        Integer idClub
) {
}