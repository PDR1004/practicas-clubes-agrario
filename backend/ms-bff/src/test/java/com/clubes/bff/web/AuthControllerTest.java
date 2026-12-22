package com.clubes.bff.web;

import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clubes.bff.client.BackendClient;
import com.clubes.bff.error.GlobalExceptionHandler;
import com.clubes.bff.security.KeycloakRealmRoleConverter;
import com.clubes.bff.security.SecurityConfig;
import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private BackendClient backendClient;

    private static RequestPostProcessor token() {
        return jwt().jwt(j -> j
                        .subject("sub-admin-club")
                        .claim("realm_access", Map.of("roles", List.of("ADMIN_CLUB"))))
                .authorities(new KeycloakRealmRoleConverter());
    }

    private static FeignException feignHttpError(int status, String body) {
        FeignException ex = mock(FeignException.class);
        when(ex.status()).thenReturn(status);
        when(ex.contentUTF8()).thenReturn(body);
        return ex;
    }

    private static FeignException feignConnectionError() {
        Request req = Request.create(
                Request.HttpMethod.GET,
                "http://ms-backend:9003/backend/auth/me",
                Collections.emptyMap(),
                null,
                StandardCharsets.UTF_8,
                new RequestTemplate()
        );
        return new FeignException.ServiceUnavailable("Upstream down", req, null, Collections.emptyMap());
    }

    @Test
    void devuelveElUsuarioAutenticadoDelegandoEnElBackend() throws Exception {
        given(backendClient.authMe()).willReturn(new AuthMeResponse(
                3, "admin-club", "Administrador", "Club", "admin-club@clubes.local",
                "ADMIN_CLUB", null, 1, null, "Club Atlético Rocamora", true));

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(3))
                .andExpect(jsonPath("$.username").value("admin-club"))
                .andExpect(jsonPath("$.nombre").value("Administrador"))
                .andExpect(jsonPath("$.apellido").value("Club"))
                .andExpect(jsonPath("$.email").value("admin-club@clubes.local"))
                .andExpect(jsonPath("$.rol").value("ADMIN_CLUB"))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.idClub").value(1))
                .andExpect(jsonPath("$.nombreLiga").isEmpty())
                .andExpect(jsonPath("$.nombreClub").value("Club Atlético Rocamora"))
                .andExpect(jsonPath("$.activo").value(true));
    }

    @Test
    void sinTokenDevuelve401ConEnvelope() throws Exception {
        mockMvc.perform(get("/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("bff_401"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());
    }

    @Test
    void siElBackendRechazaCon403ElBffDevuelve403ConElMensajeDelBackend() throws Exception {
        FeignException upstreamForbidden = feignHttpError(403,
                "{\"status\":403,\"code\":\"bff_403\",\"description\":\"Forbidden\","
                        + "\"message\":\"El usuario se encuentra inactivo\",\"correlationId\":\"backend-cid\"}");
        given(backendClient.authMe()).willThrow(upstreamForbidden);

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.description").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("El usuario se encuentra inactivo"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());
    }

    @Test
    void siElBackendResponde404ElBffDevuelve404ConElMensajeDelBackend() throws Exception {
        FeignException upstreamNotFound = feignHttpError(404,
                "{\"status\":404,\"code\":\"bff_404\",\"description\":\"Not Found\","
                        + "\"message\":\"Usuario autenticado no encontrado\"}");
        given(backendClient.authMe()).willThrow(upstreamNotFound);

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("bff_404"))
                .andExpect(jsonPath("$.message").value("Usuario autenticado no encontrado"));
    }

    @Test
    void siElBackendNoRespondeDevuelve502() throws Exception {
        given(backendClient.authMe()).willThrow(feignConnectionError());

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.code").value("bff_502"))
                .andExpect(jsonPath("$.message").value("El servicio interno no se encuentra disponible"));
    }
}
