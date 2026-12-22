package com.clubes.backend.auth;

import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clubes.backend.security.KeycloakRealmRoleConverter;
import com.clubes.backend.security.SecurityConfig;
import com.clubes.backend.security.TenantContextResolver;
import java.sql.ResultSet;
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

@WebMvcTest(controllers = AuthController.class)
@Import({
    SecurityConfig.class,
    TenantContextResolver.class,
    CurrentUserService.class,
    AuthController.class
})
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private JdbcTemplate jdbcTemplate;

    @SuppressWarnings("unchecked")
    private void stubUsuario(
            String sub,
            Integer idLiga,
            Integer idClub,
            boolean activo,
            Integer idUsuario,
            String username,
            String nombre,
            String apellido,
            String email,
            String rol,
            String nombreLiga,
            String nombreClub
    ) {
        when(jdbcTemplate.query(any(String.class), any(RowMapper.class), eq(sub)))
                .thenAnswer(invocation -> {
                    String sql = invocation.getArgument(0);
                    RowMapper<Object> mapper = invocation.getArgument(1);
                    ResultSet rs = Mockito.mock(ResultSet.class);
                    if (sql.contains("usuario_rol")) {
                        when(rs.getObject("id_usuario")).thenReturn(idUsuario);
                        when(rs.getString("username")).thenReturn(username);
                        when(rs.getString("nombre")).thenReturn(nombre);
                        when(rs.getString("apellido")).thenReturn(apellido);
                        when(rs.getString("email")).thenReturn(email);
                        when(rs.getBoolean("activo")).thenReturn(activo);
                        when(rs.getString("rol")).thenReturn(rol);
                        when(rs.getString("nombre_liga")).thenReturn(nombreLiga);
                        when(rs.getString("nombre_club")).thenReturn(nombreClub);
                    } else {
                        when(rs.getObject("id_liga")).thenReturn(idLiga);
                        when(rs.getObject("id_club")).thenReturn(idClub);
                        when(rs.getBoolean("activo")).thenReturn(activo);
                    }
                    return List.of(mapper.mapRow(rs, 0));
                });
    }

    @SuppressWarnings("unchecked")
    private void stubUsuarioNoVinculado(String sub) {
        when(jdbcTemplate.query(any(String.class), any(RowMapper.class), eq(sub)))
                .thenReturn(List.of());
    }

    @Test
    void devuelveElUsuarioAutenticadoConSuRolYAlcance() throws Exception {
        stubUsuario("sub-admin-club", null, 1, true,
                3, "admin-club", "Administrador", "Club", "admin-club@clubes.local", "ADMIN_CLUB",
                null, "Club Atlético Rocamora");

        mockMvc.perform(get("/auth/me")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-admin-club")
                                        .claim("id_club", 1)
                                        .claim("realm_access", Map.of("roles", List.of("ADMIN_CLUB"))))
                                .authorities(new KeycloakRealmRoleConverter())))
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
    void devuelveRolNuloSiElUsuarioNoTieneCargoVigente() throws Exception {
        stubUsuario("sub-sin-rol", 1, null, true,
                9, "admin", "Super", "Admin", "superadmin@clubes.local", null,
                "Liga de Fútbol de Concepción del Uruguay", null);

        mockMvc.perform(get("/auth/me")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-sin-rol")
                                        .claim("realm_access", Map.of("roles", List.of("SUPERADMIN"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value(nullValue()))
                .andExpect(jsonPath("$.idLiga").value(1))
                .andExpect(jsonPath("$.idClub").isEmpty())
                .andExpect(jsonPath("$.nombreLiga").value("Liga de Fútbol de Concepción del Uruguay"))
                .andExpect(jsonPath("$.nombreClub").isEmpty());
    }

    @Test
    void sinTokenDevuelve401ConEnvelope() throws Exception {
        mockMvc.perform(get("/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("bff_401"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void usuarioInactivoDevuelve403ConEnvelope() throws Exception {
        stubUsuario("sub-inactivo", null, 1, false,
                4, "tesorero", "Tesorero", "Desarrollo", "tesorero@clubes.local", "TESORERO",
                null, "Club Atlético Rocamora");

        mockMvc.perform(get("/auth/me")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-inactivo")
                                        .claim("id_club", 1)
                                        .claim("realm_access", Map.of("roles", List.of("TESORERO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.message").value("El usuario se encuentra inactivo"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }

    @Test
    void usuarioSinVincularDevuelve403ConEnvelope() throws Exception {
        stubUsuarioNoVinculado("sub-sin-vincular");

        mockMvc.perform(get("/auth/me")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-sin-vincular")
                                        .claim("realm_access", Map.of("roles", List.of("DELEGADO"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.message")
                        .value("El usuario autenticado no esta vinculado a una institucion"))
                .andExpect(jsonPath("$.correlationId", notNullValue()));
    }
}
