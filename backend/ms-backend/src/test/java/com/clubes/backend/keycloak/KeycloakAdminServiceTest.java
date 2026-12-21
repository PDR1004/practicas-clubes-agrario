package com.clubes.backend.keycloak;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.clubes.backend.error.ConflictException;
import com.clubes.backend.error.ResourceNotFoundException;
import com.clubes.backend.error.UpstreamServiceException;
import java.net.URI;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class KeycloakAdminServiceTest {

    private static final String BASE_URL = "http://keycloak:8080/auth";
    private static final String REALM = "clubes";
    private static final String TOKEN_URL = BASE_URL + "/realms/" + REALM + "/protocol/openid-connect/token";

    private MockRestServiceServer mockServer;
    private KeycloakAdminService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        KeycloakAdminProperties properties = new KeycloakAdminProperties(
                BASE_URL,
                REALM,
                "ms-backend-admin",
                "test-secret",
                3,
                10
        );
        service = new KeycloakAdminService(builder, properties);
    }

    @Test
    void createUserCreaUsuarioEnKeycloakYDevuelveKeycloakSub() {
        expectTokenRequest("admin-tok-1");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-1"))
                .andExpect(jsonPath("$.username").value("nuevo.delegado"))
                .andExpect(jsonPath("$.email").value("delegado2@clubes.local"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.attributes.id_club[0]").value("5"))
                .andRespond(withStatus(HttpStatus.CREATED)
                        .location(URI.create(BASE_URL + "/admin/realms/" + REALM + "/users/sub-uuid-999")));

        String sub = service.createUser(new KeycloakCreateUserCommand(
                "nuevo.delegado",
                "delegado2@clubes.local",
                "Juan",
                "Perez",
                "1234",
                null,
                5
        ));

        assertThat(sub).isEqualTo("sub-uuid-999");
        mockServer.verify();
    }

    @Test
    void createUserTraduce409DeKeycloakAConflictException() {
        expectTokenRequest("admin-tok-1");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.CONFLICT));

        KeycloakCreateUserCommand cmd = new KeycloakCreateUserCommand(
                "duplicado", "dup@clubes.local", "Dup", "User", "1234", null, 1);

        assertThatThrownBy(() -> service.createUser(cmd))
                .isInstanceOf(ConflictException.class);
        mockServer.verify();
    }

    @Test
    void assignRealmRoleObtieneRolYLoAsignaAlUsuario() {
        expectTokenRequest("admin-tok-2");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/roles/DELEGADO"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-2"))
                .andRespond(withSuccess("{\"id\":\"role-id-del\",\"name\":\"DELEGADO\"}", MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123/role-mappings/realm"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-2"))
                .andExpect(jsonPath("$[0].id").value("role-id-del"))
                .andExpect(jsonPath("$[0].name").value("DELEGADO"))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.assignRealmRole("user-123", "DELEGADO");
        mockServer.verify();
    }

    @Test
    void assignRealmRoleTraduce404AResourceNotFoundException() {
        expectTokenRequest("admin-tok-2");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/roles/ROL_INEXISTENTE"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withResourceNotFound());

        assertThatThrownBy(() -> service.assignRealmRole("user-123", "ROL_INEXISTENTE"))
                .isInstanceOf(ResourceNotFoundException.class);
        mockServer.verify();
    }

    @Test
    void removeRealmRoleQuitaElRolDelUsuario() {
        expectTokenRequest("admin-tok-3");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/roles/TESORERO"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"id\":\"role-id-tes\",\"name\":\"TESORERO\"}", MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123/role-mappings/realm"))
                .andExpect(method(HttpMethod.DELETE))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-3"))
                .andExpect(jsonPath("$[0].id").value("role-id-tes"))
                .andExpect(jsonPath("$[0].name").value("TESORERO"))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.removeRealmRole("user-123", "TESORERO");
        mockServer.verify();
    }

    @Test
    void disableUserDeshabilitaUsuarioEnKeycloak() {
        expectTokenRequest("admin-tok-4");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-4"))
                .andExpect(content().json("{\"enabled\":false}"))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.disableUser("user-123");
        mockServer.verify();
    }

    @Test
    void setUserEnabledHabilitaUsuarioEnKeycloak() {
        expectTokenRequest("admin-tok-5");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-5"))
                .andExpect(content().json("{\"enabled\":true}"))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.setUserEnabled("user-123", true);
        mockServer.verify();
    }

    @Test
    void updateUserProfileActualizaDatosDelUsuarioEnKeycloak() {
        expectTokenRequest("admin-tok-6");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-6"))
                .andExpect(jsonPath("$.username").value("nuevo.username"))
                .andExpect(jsonPath("$.email").value("nuevo@clubes.local"))
                .andExpect(jsonPath("$.firstName").value("Nuevo"))
                .andExpect(jsonPath("$.lastName").value("Apellido"))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.updateUserProfile("user-123", "nuevo.username", "nuevo@clubes.local", "Nuevo", "Apellido");
        mockServer.verify();
    }

    @Test
    void deleteUserEliminaUsuarioEnKeycloakParaCompensacion() {
        expectTokenRequest("admin-tok-7");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                .andExpect(method(HttpMethod.DELETE))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-7"))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.deleteUser("user-123");
        mockServer.verify();
    }

    @Test
    void reintentaAnteFallo5xxYSeRecuperaEnElSiguienteIntento() {
        // Intento 1: falla con 500
        expectTokenRequest("admin-tok-retry-1");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withServerError());

        // Intento 2: tiene exito
        expectTokenRequest("admin-tok-retry-2");
        mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        service.disableUser("user-123");
        mockServer.verify();
    }

    @Test
    void lanzaUpstreamServiceExceptionCuandoAgotaLosReintentosAcotados() {
        for (int i = 0; i < 3; i++) {
            expectTokenRequest("admin-tok-fail-" + i);
            mockServer.expect(requestTo(BASE_URL + "/admin/realms/" + REALM + "/users/user-123"))
                    .andExpect(method(HttpMethod.PUT))
                    .andRespond(withServerError());
        }

        assertThatThrownBy(() -> service.disableUser("user-123"))
                .isInstanceOf(UpstreamServiceException.class)
                .hasMessageContaining("3 intentos");
        mockServer.verify();
    }

    @Test
    void findUserByUsernameDevuelveLaRepresentacionCompletaDelUsuario() {
        expectTokenRequest("admin-tok-5");
        mockServer.expect(requestTo(
                        BASE_URL + "/admin/realms/" + REALM + "/users?username=admin&exact=true"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-5"))
                .andRespond(withSuccess("""
                        [{
                          "id": "sub-uuid-admin",
                          "username": "admin",
                          "email": "superadmin@clubes.local",
                          "firstName": "Super",
                          "lastName": "Admin"
                        }]
                        """, MediaType.APPLICATION_JSON));

        Optional<KeycloakUserProfile> perfil = service.findUserByUsername("admin");

        assertThat(perfil).contains(new KeycloakUserProfile(
                "sub-uuid-admin",
                "admin",
                "superadmin@clubes.local",
                "Super",
                "Admin"));
        mockServer.verify();
    }

    @Test
    void findUserByUsernameDevuelveVacioCuandoNoExisteEnKeycloak() {
        expectTokenRequest("admin-tok-6");
        mockServer.expect(requestTo(
                        BASE_URL + "/admin/realms/" + REALM + "/users?username=inexistente&exact=true"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-6"))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));

        Optional<KeycloakUserProfile> perfil = service.findUserByUsername("inexistente");

        assertThat(perfil).isEmpty();
        mockServer.verify();
    }

    @Test
    void findUserIdByUsernameSigueDevolviendoElIdReutilizandoLaBusquedaCompleta() {
        expectTokenRequest("admin-tok-7");
        mockServer.expect(requestTo(
                        BASE_URL + "/admin/realms/" + REALM + "/users?username=admin-club&exact=true"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer admin-tok-7"))
                .andRespond(withSuccess("""
                        [{
                          "id": "sub-uuid-admin-club",
                          "username": "admin-club",
                          "email": "admin.club@clubes.local",
                          "firstName": "Admin",
                          "lastName": "Club"
                        }]
                        """, MediaType.APPLICATION_JSON));

        Optional<String> id = service.findUserIdByUsername("admin-club");

        assertThat(id).contains("sub-uuid-admin-club");
        mockServer.verify();
    }

    private void expectTokenRequest(String tokenValue) {
        mockServer.expect(requestTo(TOKEN_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"access_token\":\"" + tokenValue + "\"}", MediaType.APPLICATION_JSON));
    }
}
