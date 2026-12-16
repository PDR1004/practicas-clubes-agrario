package com.clubes.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.notNullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.ResultSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(controllers = TenantContextFilterTest.TestTenantController.class)
@Import({
    SecurityConfig.class,
    TenantContextResolver.class,
    TenantContextFilterTest.TestTenantController.class
})
class TenantContextFilterTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private JdbcTemplate jdbcTemplate;

    @RestController
    static class TestTenantController {

        @GetMapping("/test/tenant/current")
        public Map<String, Object> currentTenant() {
            TenantContext ctx = TenantContextHolder.require();
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("sub", ctx.keycloakSub());
            body.put("idClub", ctx.idClub());
            body.put("idLiga", ctx.idLiga());
            body.put("hasClubScope", ctx.hasClubScope());
            body.put("hasLigaScope", ctx.hasLigaScope());
            return body;
        }

        @GetMapping("/test/tenant/club/{targetClubId}")
        public Map<String, Object> clubScopedEndpoint(@PathVariable Integer targetClubId) {
            TenantContext ctx = TenantContextHolder.require();
            ctx.assertCanAccessClub(targetClubId);
            return Map.of("idClub", targetClubId, "allowed", true);
        }
    }

    @SuppressWarnings("unchecked")
    private void stubUsuario(String sub, Integer idLiga, Integer idClub, boolean activo) {
        when(jdbcTemplate.query(any(String.class), any(RowMapper.class), eq(sub)))
                .thenAnswer(invocation -> {
                    RowMapper<Object> mapper = invocation.getArgument(1);
                    ResultSet rs = Mockito.mock(ResultSet.class);
                    when(rs.getObject("id_liga")).thenReturn(idLiga);
                    when(rs.getObject("id_club")).thenReturn(idClub);
                    when(rs.getBoolean("activo")).thenReturn(activo);
                    return List.of(mapper.mapRow(rs, 0));
                });
    }

    @SuppressWarnings("unchecked")
    private void stubUsuarioNoVinculado(String sub) {
        when(jdbcTemplate.query(any(String.class), any(RowMapper.class), eq(sub)))
                .thenReturn(List.of());
    }

    @Test
    void resuelveElAlcanceDesdeLaBaseAunqueElTokenTraigaClaimDeClub() throws Exception {
        stubUsuario("sub-club-user", null, 7, true);

        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-club-user")
                                        .claim("id_club", 7)
                                        .claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sub").value("sub-club-user"))
                .andExpect(jsonPath("$.idClub").value(7))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.hasClubScope").value(true));

        verify(jdbcTemplate, atLeastOnce())
                .query(any(String.class), any(RowMapper.class), eq("sub-club-user"));
        assertThat(TenantContextHolder.get()).isEmpty();
    }

    @Test
    void resuelveIdLigaDesdeLaBaseAunqueElTokenTraigaClaimDeLiga() throws Exception {
        stubUsuario("sub-liga-user", 2, null, true);

        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-liga-user")
                                        .claim("id_liga", 2)
                                        .claim("realm_access", Map.of("roles", List.of("SUPERADMIN"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sub").value("sub-liga-user"))
                .andExpect(jsonPath("$.idLiga").value(2))
                .andExpect(jsonPath("$.idClub").isEmpty())
                .andExpect(jsonPath("$.hasLigaScope").value(true));
    }

    @Test
    void resuelveElAlcancePorKeycloakSubCuandoFaltanClaims() throws Exception {
        stubUsuario("sub-fallback-1", null, 15, true);

        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-fallback-1")
                                        .claim("realm_access", Map.of("roles", List.of("TESORERO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sub").value("sub-fallback-1"))
                .andExpect(jsonPath("$.idClub").value(15))
                .andExpect(jsonPath("$.idLiga").isEmpty());
    }

    @Test
    void rechazaCon403AlUsuarioInactivoAunqueElTokenTraigaClaims() throws Exception {
        stubUsuario("sub-inactivo-con-claims", null, 15, false);

        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-inactivo-con-claims")
                                        .claim("id_club", 15)
                                        .claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.description").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("El usuario se encuentra inactivo"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void rechazaCon403AlUsuarioInactivoSinClaims() throws Exception {
        stubUsuario("sub-inactivo", null, 15, false);

        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-inactivo")
                                        .claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.message").value("El usuario se encuentra inactivo"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void rechazaCon403AlUsuarioSinRegistroEnLaBase() throws Exception {
        stubUsuarioNoVinculado("sub-sin-vincular");

        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-sin-vincular")
                                        .claim("id_club", 3)
                                        .claim("realm_access", Map.of("roles", List.of("ADMIN_CLUB"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.message")
                        .value("El usuario autenticado no esta vinculado a una institucion"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void rechazaCon403SiElTokenTraeIdLigaEIdClub() throws Exception {
        mockMvc.perform(get("/test/tenant/current")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-ambiguo")
                                        .claim("id_liga", 2)
                                        .claim("id_club", 15)
                                        .claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void bloqueaCon403AccesoAOtroClubDistintoDelTenantActual() throws Exception {
        stubUsuario("sub-club-1", null, 1, true);

        mockMvc.perform(get("/test/tenant/club/99")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-club-1")
                                        .claim("id_club", 1)
                                        .claim("realm_access", Map.of("roles", List.of("ADMIN_CLUB"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("bff_403"));

        mockMvc.perform(get("/test/tenant/club/1")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-club-1")
                                        .claim("id_club", 1)
                                        .claim("realm_access", Map.of("roles", List.of("ADMIN_CLUB"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idClub").value(1));
    }
}
