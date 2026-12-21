package com.clubes.backend.keycloak;

import com.clubes.backend.error.ConflictException;
import com.clubes.backend.error.ResourceNotFoundException;
import com.clubes.backend.error.UpstreamServiceException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

@Service
@EnableConfigurationProperties(KeycloakAdminProperties.class)
public class KeycloakAdminService {

    private final RestClient restClient;
    private final KeycloakAdminProperties properties;

    public KeycloakAdminService(RestClient.Builder restClientBuilder, KeycloakAdminProperties properties) {
        this.restClient = restClientBuilder.baseUrl(properties.baseUrl()).build();
        this.properties = properties;
    }

    public String createUser(KeycloakCreateUserCommand command) {
        return executeWithRetry(() -> {
            String token = fetchServiceAccountToken();
            Map<String, Object> payload = buildUserPayload(command);

            ResponseEntity<Void> response = restClient.post()
                    .uri("/admin/realms/{realm}/users", properties.realm())
                    .headers(h -> h.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();

            URI location = response.getHeaders().getLocation();
            if (location == null) {
                throw new UpstreamServiceException("Keycloak no devolvio el header Location al crear el usuario");
            }
            String path = location.getPath();
            int lastSlash = path.lastIndexOf('/');
            return lastSlash >= 0 ? path.substring(lastSlash + 1) : path;
        });
    }

    public void assignRealmRole(String keycloakUserId, String roleName) {
        executeWithRetry(() -> {
            String token = fetchServiceAccountToken();
            Map<String, Object> roleRep = fetchRealmRoleRepresentation(token, roleName);

            restClient.post()
                    .uri("/admin/realms/{realm}/users/{userId}/role-mappings/realm",
                            properties.realm(), keycloakUserId)
                    .headers(h -> h.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(List.of(roleRep))
                    .retrieve()
                    .toBodilessEntity();
            return null;
        });
    }

    public void removeRealmRole(String keycloakUserId, String roleName) {
        executeWithRetry(() -> {
            String token = fetchServiceAccountToken();
            Map<String, Object> roleRep = fetchRealmRoleRepresentation(token, roleName);

            restClient.method(HttpMethod.DELETE)
                    .uri("/admin/realms/{realm}/users/{userId}/role-mappings/realm",
                            properties.realm(), keycloakUserId)
                    .headers(h -> h.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(List.of(roleRep))
                    .retrieve()
                    .toBodilessEntity();
            return null;
        });
    }

    public void disableUser(String keycloakUserId) {
        setUserEnabled(keycloakUserId, false);
    }

    public void setUserEnabled(String keycloakUserId, boolean enabled) {
        executeWithRetry(() -> {
            String token = fetchServiceAccountToken();

            restClient.put()
                    .uri("/admin/realms/{realm}/users/{userId}", properties.realm(), keycloakUserId)
                    .headers(h -> h.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("enabled", enabled))
                    .retrieve()
                    .toBodilessEntity();
            return null;
        });
    }

    public void updateUserProfile(
            String keycloakUserId,
            String username,
            String email,
            String firstName,
            String lastName
    ) {
        executeWithRetry(() -> {
            String token = fetchServiceAccountToken();
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("username", username);
            payload.put("email", email);
            payload.put("firstName", firstName);
            payload.put("lastName", lastName);
            payload.put("emailVerified", true);

            restClient.put()
                    .uri("/admin/realms/{realm}/users/{userId}", properties.realm(), keycloakUserId)
                    .headers(h -> h.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
            return null;
        });
    }

    public void deleteUser(String keycloakUserId) {
        executeWithRetry(() -> {
            String token = fetchServiceAccountToken();

            restClient.delete()
                    .uri("/admin/realms/{realm}/users/{userId}", properties.realm(), keycloakUserId)
                    .headers(h -> h.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();
            return null;
        });
    }

    /**
     * Devuelve la representacion completa del usuario del realm con ese username, si existe.
     * Es la fuente de verdad de identidad que usa la semilla de desarrollo para proyectar
     * username, email, nombre y apellido en PostgreSQL.
     */
    public Optional<KeycloakUserProfile> findUserByUsername(String username) {
        return executeWithRetry(() -> {
            String token = fetchServiceAccountToken();

            List<Map<String, Object>> users = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/admin/realms/{realm}/users")
                            .queryParam("username", username)
                            .queryParam("exact", "true")
                            .build(properties.realm()))
                    .headers(h -> h.setBearerAuth(token))
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (users == null || users.isEmpty()) {
                return Optional.<KeycloakUserProfile>empty();
            }
            Map<String, Object> user = users.get(0);
            String id = asString(user.get("id"));
            if (!StringUtils.hasText(id)) {
                return Optional.<KeycloakUserProfile>empty();
            }
            return Optional.of(new KeycloakUserProfile(
                    id,
                    asString(user.get("username")),
                    asString(user.get("email")),
                    asString(user.get("firstName")),
                    asString(user.get("lastName"))
            ));
        });
    }

    /**
     * Devuelve el id (claim {@code sub}) del usuario del realm con ese username, si existe.
     * Se mantiene por compatibilidad; internamente reutiliza {@link #findUserByUsername(String)}.
     */
    public Optional<String> findUserIdByUsername(String username) {
        return findUserByUsername(username).map(KeycloakUserProfile::id).filter(StringUtils::hasText);
    }

    private static String asString(Object value) {
        return value instanceof String text ? text : null;
    }

    private Map<String, Object> fetchRealmRoleRepresentation(String token, String roleName) {
        Map<String, Object> role = restClient.get()
                .uri("/admin/realms/{realm}/roles/{roleName}", properties.realm(), roleName)
                .headers(h -> h.setBearerAuth(token))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
        if (role == null || !role.containsKey("id")) {
            throw new ResourceNotFoundException("Rol de Keycloak no encontrado: " + roleName);
        }
        return Map.of("id", role.get("id"), "name", role.get("name"));
    }

    private String fetchServiceAccountToken() {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", properties.clientId());
        form.add("client_secret", properties.clientSecret());

        Map<String, Object> tokenResponse = restClient.post()
                .uri("/realms/{realm}/protocol/openid-connect/token", properties.realm())
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});

        if (tokenResponse == null || !(tokenResponse.get("access_token") instanceof String accessToken)
                || !StringUtils.hasText(accessToken)) {
            throw new UpstreamServiceException("No se pudo obtener access_token del cliente de administracion de Keycloak");
        }
        return accessToken;
    }

    private static Map<String, Object> buildUserPayload(KeycloakCreateUserCommand command) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("username", command.username());
        payload.put("email", command.email());
        payload.put("firstName", command.firstName());
        payload.put("lastName", command.lastName());
        payload.put("enabled", true);
        payload.put("emailVerified", true);

        Map<String, List<String>> attributes = new LinkedHashMap<>();
        if (command.idLiga() != null) {
            attributes.put("id_liga", List.of(String.valueOf(command.idLiga())));
        }
        if (command.idClub() != null) {
            attributes.put("id_club", List.of(String.valueOf(command.idClub())));
        }
        if (!attributes.isEmpty()) {
            payload.put("attributes", attributes);
        }

        if (StringUtils.hasText(command.initialPassword())) {
            payload.put("credentials", List.of(Map.of(
                    "type", "password",
                    "value", command.initialPassword(),
                    "temporary", false
            )));
        }
        return payload;
    }

    private <T> T executeWithRetry(Supplier<T> action) {
        int maxAttempts = Math.max(1, properties.maxAttempts());
        RuntimeException lastTransientError = null;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                return action.get();
            } catch (HttpClientErrorException ex) {
                if (ex.getStatusCode() == HttpStatus.CONFLICT) {
                    throw new ConflictException("El usuario ya existe en Keycloak");
                }
                if (ex.getStatusCode() == HttpStatus.NOT_FOUND) {
                    throw new ResourceNotFoundException("Usuario o rol no encontrado en Keycloak");
                }
                throw new UpstreamServiceException("Error de cliente al invocar Keycloak Admin API: " + ex.getStatusCode(), ex);
            } catch (HttpServerErrorException | ResourceAccessException ex) {
                lastTransientError = ex;
                if (attempt < maxAttempts && properties.retryBackoffMs() > 0) {
                    try {
                        Thread.sleep(properties.retryBackoffMs());
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new UpstreamServiceException("Reintento interrumpido al invocar Keycloak", ie);
                    }
                }
            }
        }
        throw new UpstreamServiceException("Fallo la comunicacion con Keycloak tras " + maxAttempts + " intentos", lastTransientError);
    }
}