package com.clubes.backend.auth;

import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clubes.backend.error.UpstreamServiceException;
import com.clubes.backend.keycloak.KeycloakAdminService;
import com.clubes.backend.security.KeycloakRealmRoleConverter;
import com.clubes.backend.security.SecurityConfig;
import com.clubes.backend.security.TenantContextResolver;
import java.sql.ResultSet;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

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

    @MockitoBean
    private KeycloakAdminService keycloakAdminService;

    @MockitoBean
    private PlatformTransactionManager transactionManager;

    @BeforeEach
    void setUp() {
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
    }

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
            String telefono,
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
                        when(rs.getString("telefono")).thenReturn(telefono);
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

    private void stubAdminClub() {
        stubUsuario("sub-admin-club", null, 1, true,
                3, "admin-club", "Administrador", "Club", "admin-club@clubes.local",
                "3415551234", "ADMIN_CLUB", null, "Club Atlético Rocamora");
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder adminClubPatch(String body) {
        return patch("/auth/me")
                .with(jwt().jwt(j -> j
                                .subject("sub-admin-club")
                                .claim("id_club", 1)
                                .claim("realm_access", Map.of("roles", List.of("ADMIN_CLUB"))))
                        .authorities(new KeycloakRealmRoleConverter()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body);
    }

    @Test
    void devuelveElUsuarioAutenticadoConSuRolAlcanceYTelefono() throws Exception {
        stubAdminClub();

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
                .andExpect(jsonPath("$.telefono").value("3415551234"))
                .andExpect(jsonPath("$.rol").value("ADMIN_CLUB"))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.idClub").value(1))
                .andExpect(jsonPath("$.nombreLiga").isEmpty())
                .andExpect(jsonPath("$.nombreClub").value("Club Atlético Rocamora"))
                .andExpect(jsonPath("$.activo").value(true));
    }

    @Test
    void devuelveTelefonoNuloYTelefonoRolNuloSiElUsuarioNoTieneCargoVigente() throws Exception {
        stubUsuario("sub-sin-rol", 1, null, true,
                9, "admin", "Super", "Admin", "superadmin@clubes.local", null, null,
                "Liga de Fútbol de Concepción del Uruguay", null);

        mockMvc.perform(get("/auth/me")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-sin-rol")
                                        .claim("realm_access", Map.of("roles", List.of("SUPERADMIN"))))
                                .authorities(new KeycloakRealmRoleConverter())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telefono").value(nullValue()))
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
                4, "tesorero", "Tesorero", "Desarrollo", "tesorero@clubes.local", null,
                "TESORERO", null, "Club Atlético Rocamora");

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

    @Test
    void patchParcialActualizaPerfilSincronizaKeycloakYDevuelveRespuestaActualizada() throws Exception {
        stubAdminClub();

        mockMvc.perform(adminClubPatch("{\"nombre\":\"  Nuevo Nombre  \",\"telefono\":\"  3415559999  \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Nuevo Nombre"))
                .andExpect(jsonPath("$.apellido").value("Club"))
                .andExpect(jsonPath("$.email").value("admin-club@clubes.local"))
                .andExpect(jsonPath("$.telefono").value("3415559999"))
                .andExpect(jsonPath("$.rol").value("ADMIN_CLUB"));

        verify(keycloakAdminService).updateUserProfile(
                "sub-admin-club", "admin-club", "admin-club@clubes.local", "Nuevo Nombre", "Club");
        verify(jdbcTemplate).update(
                anyString(), eq("Nuevo Nombre"), eq("Club"), eq("admin-club@clubes.local"),
                eq("3415559999"), eq(3), eq("sub-admin-club"));
    }

    @Test
    void patchTelefonoVacioGuardaNullYSoloActualizaBase() throws Exception {
        stubAdminClub();

        mockMvc.perform(adminClubPatch("{\"telefono\":\"   \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Administrador"))
                .andExpect(jsonPath("$.apellido").value("Club"))
                .andExpect(jsonPath("$.email").value("admin-club@clubes.local"))
                .andExpect(jsonPath("$.telefono").value(nullValue()));

        verify(keycloakAdminService, never()).updateUserProfile(anyString(), anyString(), anyString(), anyString(), anyString());
        verify(jdbcTemplate).update(
                anyString(), eq("Administrador"), eq("Club"), eq("admin-club@clubes.local"),
                isNull(), eq(3), eq("sub-admin-club"));
    }

    @Test
    void patchEmailDuplicadoDevuelve409SinModificarNada() throws Exception {
        stubAdminClub();
        when(jdbcTemplate.queryForObject(anyString(), eq(Long.class), any(), any())).thenReturn(1L);

        mockMvc.perform(adminClubPatch("{\"email\":\"otro@clubes.local\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("bff_409"))
                .andExpect(jsonPath("$.message").value("El email ya existe"));

        verify(keycloakAdminService, never()).updateUserProfile(anyString(), anyString(), anyString(), anyString(), anyString());
        verify(jdbcTemplate, never()).update(anyString(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void patchValidaCamposObligatoriosEmailYLongitudTelefono() throws Exception {
        stubAdminClub();

        mockMvc.perform(adminClubPatch("{\"nombre\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El nombre es obligatorio"));
        mockMvc.perform(adminClubPatch("{\"apellido\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El apellido es obligatorio"));
        mockMvc.perform(adminClubPatch("{\"email\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El email es obligatorio"));
        mockMvc.perform(adminClubPatch("{\"email\":\"no-es-email\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El email no tiene un formato valido"));
        mockMvc.perform(adminClubPatch("{\"telefono\":\"1234567890123456789012345678901\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El telefono no puede superar los 30 caracteres"));
    }

    @Test
    void patchSinTokenDevuelve401() throws Exception {
        mockMvc.perform(patch("/auth/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("bff_401"));
    }

    @Test
    void patchUsuarioInactivoDevuelve403() throws Exception {
        stubUsuario("sub-inactivo", null, 1, false,
                4, "tesorero", "Tesorero", "Desarrollo", "tesorero@clubes.local", null,
                "TESORERO", null, "Club Atlético Rocamora");

        mockMvc.perform(patch("/auth/me")
                        .with(jwt().jwt(j -> j
                                        .subject("sub-inactivo")
                                        .claim("id_club", 1)
                                        .claim("realm_access", Map.of("roles", List.of("TESORERO"))))
                                .authorities(new KeycloakRealmRoleConverter()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("bff_403"));
    }

    @Test
    void patchIgnoraCamposNoPermitidosYNoCambiaRolAlcanceUsernameNiActivo() throws Exception {
        stubAdminClub();

        mockMvc.perform(adminClubPatch("""
                        {"nombre":"Nuevo","rol":"SUPERADMIN","activo":false,"idClub":999,
                         "idLiga":4,"username":"otro","dni":"99999999","keycloak_sub":"otro-sub"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Nuevo"))
                .andExpect(jsonPath("$.username").value("admin-club"))
                .andExpect(jsonPath("$.rol").value("ADMIN_CLUB"))
                .andExpect(jsonPath("$.idClub").value(1))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.activo").value(true));

        verify(keycloakAdminService).updateUserProfile(
                "sub-admin-club", "admin-club", "admin-club@clubes.local", "Nuevo", "Club");
        verify(jdbcTemplate).update(
                anyString(), eq("Nuevo"), eq("Club"), eq("admin-club@clubes.local"),
                eq("3415551234"), eq(3), eq("sub-admin-club"));
    }

    @Test
    void patchCompensaKeycloakSiFallaLaActualizacionLocal() throws Exception {
        stubAdminClub();
        doThrow(new RuntimeException("DB caida")).when(jdbcTemplate)
                .update(anyString(), any(), any(), any(), any(), any(), any());

        mockMvc.perform(adminClubPatch("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isInternalServerError());

        verify(keycloakAdminService).updateUserProfile(
                "sub-admin-club", "admin-club", "admin-club@clubes.local", "Nuevo", "Club");
        verify(keycloakAdminService).updateUserProfile(
                "sub-admin-club", "admin-club", "admin-club@clubes.local", "Administrador", "Club");
    }

    @Test
    void patchDevuelve502SiFallaKeycloakSinTocarBase() throws Exception {
        stubAdminClub();
        doThrow(new UpstreamServiceException("Keycloak no disponible"))
                .when(keycloakAdminService)
                .updateUserProfile("sub-admin-club", "admin-club", "admin-club@clubes.local", "Nuevo", "Club");

        mockMvc.perform(adminClubPatch("{\"nombre\":\"Nuevo\"}"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("bff_502"));

        verify(jdbcTemplate, never()).update(anyString(), any(), any(), any(), any(), any(), any());
    }
}
