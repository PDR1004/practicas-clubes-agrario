package com.clubes.bff.error;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(controllers = GlobalExceptionHandlerTest.TestErrorController.class)
@Import({
    SecurityConfig.class,
    GlobalExceptionHandler.class,
    GlobalExceptionHandlerTest.TestErrorController.class
})
class GlobalExceptionHandlerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @RestController
    static class TestErrorController {

        @GetMapping("/test/error/400")
        public void badRequest() {
            throw new IllegalArgumentException("Campo periodo invalido");
        }

        @GetMapping("/test/error/401")
        public void unauthorized() {
            throw new BadCredentialsException("Credenciales invalidas");
        }

        @GetMapping("/test/error/403")
        public void forbidden() {
            throw new AccessDeniedException("Sin permiso para este club");
        }

        @GetMapping("/test/error/404")
        public void notFound() {
            throw new ResourceNotFoundException("Jugador no encontrado");
        }

        @GetMapping("/test/error/409")
        public void conflict() {
            throw new ConflictException("El jugador ya tiene un fichaje vigente");
        }

        @GetMapping("/test/error/422")
        public void businessRule() {
            throw new BusinessRuleException("Maximo 2 tutores vigentes por jugador");
        }

        @GetMapping("/test/error/500")
        public void unexpected() {
            throw new RuntimeException("Fallo interno no esperado");
        }

        @GetMapping("/test/error/502")
        public void badGateway() {
            Request req = Request.create(
                    Request.HttpMethod.GET,
                    "http://ms-backend:9003/backend/ping",
                    Collections.emptyMap(),
                    null,
                    StandardCharsets.UTF_8,
                    new RequestTemplate()
            );
            throw new FeignException.ServiceUnavailable("Upstream down", req, null, Collections.emptyMap());
        }
    }

    @Test
    void mapea400BadRequestConPrefijoBffYCorrelationId() throws Exception {
        mockMvc.perform(get("/test/error/400")
                        .header(CorrelationIdResolver.HEADER_NAME, "corr-bff-400")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isBadRequest())
                .andExpect(header().string(CorrelationIdResolver.HEADER_NAME, "corr-bff-400"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("bff_400"))
                .andExpect(jsonPath("$.description").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Campo periodo invalido"))
                .andExpect(jsonPath("$.correlationId").value("corr-bff-400"));
    }

    @Test
    void mapea401Unauthorized() throws Exception {
        mockMvc.perform(get("/test/error/401")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("bff_401"))
                .andExpect(jsonPath("$.description").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Credenciales invalidas"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void mapea403Forbidden() throws Exception {
        mockMvc.perform(get("/test/error/403")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.description").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("Sin permiso para este club"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void mapea404NotFound() throws Exception {
        mockMvc.perform(get("/test/error/404")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.code").value("bff_404"))
                .andExpect(jsonPath("$.description").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Jugador no encontrado"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void mapea409Conflict() throws Exception {
        mockMvc.perform(get("/test/error/409")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.code").value("bff_409"))
                .andExpect(jsonPath("$.description").value("Conflict"))
                .andExpect(jsonPath("$.message").value("El jugador ya tiene un fichaje vigente"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void mapea422UnprocessableEntity() throws Exception {
        mockMvc.perform(get("/test/error/422")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.code").value("bff_422"))
                .andExpect(jsonPath("$.description").value("Unprocessable Entity"))
                .andExpect(jsonPath("$.message").value("Maximo 2 tutores vigentes por jugador"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void mapea500InternalServerError() throws Exception {
        mockMvc.perform(get("/test/error/500")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.code").value("bff_500"))
                .andExpect(jsonPath("$.description").value("Internal Server Error"))
                .andExpect(jsonPath("$.message").value("Error interno del servidor"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void mapea502BadGatewayAnteFalloDeServicioInterno() throws Exception {
        mockMvc.perform(get("/test/error/502")
                        .with(jwt().jwt(j -> j.claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.code").value("bff_502"))
                .andExpect(jsonPath("$.description").value("Bad Gateway"))
                .andExpect(jsonPath("$.message").value("El servicio interno no se encuentra disponible"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }
}
