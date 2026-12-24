package com.clubes.bff.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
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
                Request.HttpMethod.PATCH,
                "http://ms-backend:9003/backend/auth/me",
                Collections.emptyMap(),
                null,
                StandardCharsets.UTF_8,
                new RequestTemplate()
        );
        return new FeignException.ServiceUnavailable("Upstream down", req, null, Collections.emptyMap());
    }

    private static AuthMeResponse perfilActualizado(String nombre, String telefono) {
        return new AuthMeResponse(
                3, "admin-club", nombre, "Club", "admin-club@clubes.local", telefono,
                "ADMIN_CLUB", null, 1, null, "Club Atlético Rocamora", true);
    }

    @Test
    void devuelveElUsuarioAutenticadoDelegandoEnElBackend() throws Exception {
        given(backendClient.authMe()).willReturn(perfilActualizado("Administrador", "3415551234"));

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(3))
                .andExpect(jsonPath("$.username").value("admin-club"))
                .andExpect(jsonPath("$.nombre").value("Administrador"))
                .andExpect(jsonPath("$.apellido").value("Club"))
                .andExpect(jsonPath("$.email").value("admin-club@clubes.local"))
                .andExpect(jsonPath("$.telefono").value("3415551234"))
                .andExpect(jsonPath("$.rol").value("ADMIN_CLUB"))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.idClub").value(1))
                .andExpect(jsonPath("$.nombreLiga").isEmpty())
                .andExpect(jsonPath("$.nombreClub").value("Club Atlético Rocamora"))
                .andExpect(jsonPath("$.activo").value(true));
    }

    @Test
    void patchDelegaEnBackendYDevuelvePerfilActualizado() throws Exception {
        given(backendClient.actualizarPerfil(any())).willReturn(perfilActualizado("Nuevo Nombre", "3415559999"));

        mockMvc.perform(patch("/auth/me")
                        .with(token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nuevo Nombre\",\"apellido\":\"Club\","
                                + "\"email\":\"admin-club@clubes.local\",\"telefono\":\"3415559999\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Nuevo Nombre"))
                .andExpect(jsonPath("$.apellido").value("Club"))
                .andExpect(jsonPath("$.email").value("admin-club@clubes.local"))
                .andExpect(jsonPath("$.telefono").value("3415559999"))
                .andExpect(jsonPath("$.rol").value("ADMIN_CLUB"));

        ArgumentCaptor<ActualizarPerfilRequest> captor = ArgumentCaptor.forClass(ActualizarPerfilRequest.class);
        verify(backendClient).actualizarPerfil(captor.capture());
        ActualizarPerfilRequest enviado = captor.getValue();
        assertThat(enviado.nombre()).isEqualTo("Nuevo Nombre");
        assertThat(enviado.apellido()).isEqualTo("Club");
        assertThat(enviado.email()).isEqualTo("admin-club@clubes.local");
        assertThat(enviado.telefono()).isEqualTo("3415559999");
    }

    @Test
    void patchReenviaBodyParcialEIgnoraCamposNoPermitidos() throws Exception {
        given(backendClient.actualizarPerfil(any())).willReturn(perfilActualizado("Administrador", "3415559999"));

        mockMvc.perform(patch("/auth/me")
                        .with(token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"telefono\":\"3415559999\",\"rol\":\"SUPERADMIN\",\"activo\":false,"
                                + "\"idClub\":999,\"idLiga\":4,\"username\":\"otro\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telefono").value("3415559999"));

        ArgumentCaptor<ActualizarPerfilRequest> captor = ArgumentCaptor.forClass(ActualizarPerfilRequest.class);
        verify(backendClient).actualizarPerfil(captor.capture());
        ActualizarPerfilRequest enviado = captor.getValue();
        assertThat(enviado.telefono()).isEqualTo("3415559999");
        assertThat(enviado.nombre()).isNull();
        assertThat(enviado.apellido()).isNull();
        assertThat(enviado.email()).isNull();
    }

    @Test
    void patchSinTokenDevuelve401ConEnvelope() throws Exception {
        mockMvc.perform(patch("/auth/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("bff_401"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());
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
        given(backendClient.actualizarPerfil(any())).willThrow(upstreamForbidden);

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.description").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("El usuario se encuentra inactivo"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());

        mockMvc.perform(patch("/auth/me")
                        .with(token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.message").value("El usuario se encuentra inactivo"));
    }

    @Test
    void patchPropaga400DeValidacionDelBackend() throws Exception {
        FeignException upstreamBadRequest = feignHttpError(400,
                "{\"status\":400,\"code\":\"bff_400\",\"description\":\"Bad Request\","
                        + "\"message\":\"El nombre es obligatorio\"}");
        given(backendClient.actualizarPerfil(any())).willThrow(upstreamBadRequest);

        mockMvc.perform(patch("/auth/me")
                        .with(token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("bff_400"))
                .andExpect(jsonPath("$.message").value("El nombre es obligatorio"));
    }

    @Test
    void patchPropaga409DeEmailDuplicadoDelBackend() throws Exception {
        FeignException upstreamConflict = feignHttpError(409,
                "{\"status\":409,\"code\":\"bff_409\",\"description\":\"Conflict\","
                        + "\"message\":\"El email ya existe\"}");
        given(backendClient.actualizarPerfil(any())).willThrow(upstreamConflict);

        mockMvc.perform(patch("/auth/me")
                        .with(token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"otro@clubes.local\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.code").value("bff_409"))
                .andExpect(jsonPath("$.message").value("El email ya existe"));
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
        given(backendClient.actualizarPerfil(any())).willThrow(feignConnectionError());

        mockMvc.perform(get("/auth/me").with(token()))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.code").value("bff_502"))
                .andExpect(jsonPath("$.message").value("El servicio interno no se encuentra disponible"));

        mockMvc.perform(patch("/auth/me")
                        .with(token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("bff_502"))
                .andExpect(jsonPath("$.message").value("El servicio interno no se encuentra disponible"));
    }
}
