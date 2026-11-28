package com.clubes.backend.keycloak;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "keycloak.admin")
public record KeycloakAdminProperties(
        String baseUrl,
        String realm,
        String clientId,
        String clientSecret,
        int maxAttempts,
        long retryBackoffMs
) {
    public KeycloakAdminProperties {
        if (maxAttempts <= 0) {
            maxAttempts = 3;
        }
        if (retryBackoffMs < 0) {
            retryBackoffMs = 100;
        }
    }
}