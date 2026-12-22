package com.clubes.backend.usuarios;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clubes.backend.AbstractPostgresIT;
import com.clubes.backend.error.ConflictException;
import com.clubes.backend.error.UpstreamServiceException;
import com.clubes.backend.keycloak.KeycloakAdminService;
import com.clubes.backend.keycloak.KeycloakCreateUserCommand;
import com.clubes.backend.keycloak.KeycloakUserProfile;
import com.clubes.backend.seeding.DevSeedService;
import com.clubes.backend.security.KeycloakRealmRoleConverter;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@AutoConfigureMockMvc
class UsuariosApiIT extends AbstractPostgresIT {

    private static final String TEMPORADA_INICIO = "2026-01-01";
    private static final String CUIT_CLUB_AJENO = "IT-99999999-9";

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    DevSeedService devSeedService;

    @MockitoBean
    KeycloakAdminService keycloakAdminService;

    private Integer idLiga;
    private Integer idClub;
    private Integer idClubAjeno;
    private Integer cccClub1;
    private Integer cccClubAjeno;

    @BeforeEach
    void setUp() {
        cleanFixtures();
        when(keycloakAdminService.findUserIdByUsername(anyString()))
                .thenAnswer(invocation -> Optional.of("sub-" + invocation.getArgument(0)));
        when(keycloakAdminService.findUserByUsername(anyString()))
                .thenAnswer(invocation -> {
                    String username = invocation.getArgument(0);
                    return Optional.of(new KeycloakUserProfile(
                            "sub-" + username,
                            username,
                            username + "@clubes.local",
                            "Test",
                            "User"));
                });
        devSeedService.execute();

        idLiga = jdbcTemplate.queryForObject(
                "SELECT id_liga FROM liga WHERE nombre = 'Liga de Desarrollo'", Integer.class);
        idClub = jdbcTemplate.queryForObject(
                "SELECT id_club FROM club WHERE cuit = '30-00000000-1'", Integer.class);
        List<Integer> clubAjenos = jdbcTemplate.queryForList(
                "SELECT id_club FROM club WHERE cuit = ?", Integer.class, CUIT_CLUB_AJENO);
        idClubAjeno = clubAjenos.isEmpty()
                ? jdbcTemplate.queryForObject("""
                        INSERT INTO club (id_liga, nombre, cuit, activo)
                        VALUES (?, 'IT Club Ajeno', ?, true)
                        RETURNING id_club
                        """, Integer.class, idLiga, CUIT_CLUB_AJENO)
                : clubAjenos.getFirst();

        cccClub1 = jdbcTemplate.queryForObject("""
                SELECT id_club_temporada_categoria
                FROM club_temporada_categoria
                WHERE id_club = ? AND activa = true
                ORDER BY id_club_temporada_categoria
                LIMIT 1
                """, Integer.class, idClub);
        Integer idTemporada = jdbcTemplate.queryForObject(
                "SELECT id_temporada FROM temporada WHERE id_liga = ? AND anio = 2026", Integer.class, idLiga);
        Integer idCategoria2011 = jdbcTemplate.queryForObject(
                "SELECT id_categoria FROM categoria WHERE id_liga = ? AND nombre = '2011'", Integer.class, idLiga);
        List<Integer> cccAjenos = jdbcTemplate.queryForList("""
                SELECT id_club_temporada_categoria
                FROM club_temporada_categoria
                WHERE id_club = ? AND id_temporada = ? AND id_categoria = ?
                """, Integer.class, idClubAjeno, idTemporada, idCategoria2011);
        cccClubAjeno = cccAjenos.isEmpty()
                ? jdbcTemplate.queryForObject("""
                        INSERT INTO club_temporada_categoria (id_club, id_temporada, id_categoria, activa)
                        VALUES (?, ?, ?, true)
                        RETURNING id_club_temporada_categoria
                        """, Integer.class, idClubAjeno, idTemporada, idCategoria2011)
                : cccAjenos.getFirst();
    }

    @AfterEach
    void tearDown() {
        cleanFixtures();
    }

    private void cleanFixtures() {
        jdbcTemplate.update("""
                DELETE FROM usuario_categoria
                WHERE id_usuario IN (SELECT id_usuario FROM usuario WHERE username LIKE 'it-%')
                """);
        jdbcTemplate.update("""
                DELETE FROM usuario_rol
                WHERE id_usuario IN (SELECT id_usuario FROM usuario WHERE username LIKE 'it-%')
                """);
        jdbcTemplate.update("DELETE FROM usuario WHERE username LIKE 'it-%'");
        jdbcTemplate.update("""
                DELETE FROM club_temporada_categoria
                WHERE id_club IN (SELECT id_club FROM club WHERE cuit = ?)
                """, CUIT_CLUB_AJENO);
        jdbcTemplate.update("DELETE FROM club WHERE cuit = ?", CUIT_CLUB_AJENO);
    }

    private RequestPostProcessor user(String username, String... roles) {
        return jwt().jwt(j -> j
                        .subject("sub-" + username)
                        .claim("realm_access", Map.of("roles", Arrays.asList(roles))))
                .authorities(new KeycloakRealmRoleConverter());
    }

    private String json(Object value) throws Exception {
        return objectMapper.writeValueAsString(value);
    }

    private Map<String, Object> crearPayload(String username, String rol) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("username", username);
        payload.put("email", username + "@it.local");
        payload.put("nombre", "Test");
        payload.put("apellido", "User");
        payload.put("passwordInicial", "secreto123");
        payload.put("rol", rol);
        return payload;
    }

    private Integer idUsuario(String username) {
        return jdbcTemplate.queryForObject(
                "SELECT id_usuario FROM usuario WHERE username = ?", Integer.class, username);
    }

    private Integer crearUsuarioFixture(String username, Integer club, Integer liga, String rol) {
        return crearUsuarioConSub(username, "sub-" + username, club, liga, rol);
    }

    private Integer crearUsuarioConSub(
            String username, String keycloakSub, Integer club, Integer liga, String rol) {
        Integer id = jdbcTemplate.queryForObject("""
                INSERT INTO usuario (id_liga, id_club, keycloak_sub, username, email, nombre, apellido, activo)
                VALUES (?, ?, ?, ?, ?, 'Test', 'User', true)
                RETURNING id_usuario
                """, Integer.class, liga, club, keycloakSub, username, username + "@it.local");
        asignarRolFixture(id, rol, LocalDate.parse(TEMPORADA_INICIO), null);
        return id;
    }

    private void asignarRolFixture(Integer idUsuario, String rol, LocalDate inicio, LocalDate fin) {
        Integer idRol = jdbcTemplate.queryForObject(
                "SELECT id_rol FROM rol WHERE nombre = ?", Integer.class, rol);
        jdbcTemplate.update("""
                INSERT INTO usuario_rol (id_usuario, id_rol, fecha_inicio, fecha_fin)
                VALUES (?, ?, ?, ?)
                """, idUsuario, idRol, inicio, fin);
    }

    private void asignarCategoriaFixture(Integer idUsuario, Integer idCcc, String rol) {
        jdbcTemplate.update("""
                INSERT INTO usuario_categoria (id_usuario, id_club_temporada_categoria, rol_en_categoria)
                VALUES (?, ?, ?)
                """, idUsuario, idCcc, rol);
    }

    @Test
    void listadoYFiltrosAplicanTenantYRoles() throws Exception {
        crearUsuarioFixture("it-ajeno", idClubAjeno, null, "DELEGADO");

        mockMvc.perform(get("/usuarios").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].username", hasItems(
                        "admin-club", "tesorero", "delegado", "entrenador")))
                .andExpect(jsonPath("$[*].username", not(hasItem("admin"))))
                .andExpect(jsonPath("$[*].username", not(hasItem("it-ajeno"))));

        mockMvc.perform(get("/usuarios").param("rol", "DELEGADO").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].username").value("delegado"))
                .andExpect(jsonPath("$[0].rolVigente").value("DELEGADO"));

        mockMvc.perform(get("/usuarios").param("q", "teso").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].username").value("tesorero"));

        mockMvc.perform(get("/usuarios").with(user("admin", "SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].username", hasItems("admin", "it-ajeno")));

        mockMvc.perform(get("/usuarios").param("rol", "NO_EXISTE").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/usuarios"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("bff_401"));

        for (String[] rol : List.of(
                new String[]{"tesorero", "TESORERO"},
                new String[]{"delegado", "DELEGADO"},
                new String[]{"entrenador", "ENTRENADOR"})) {
            mockMvc.perform(get("/usuarios").with(user(rol[0], rol[1])))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("bff_403"));
        }
    }

    @Test
    void listadoYDetalleIncluyenNombresInstitucionalesDeLigaYClub() throws Exception {
        mockMvc.perform(get("/usuarios").param("rol", "SUPERADMIN").with(user("admin", "SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].username").value("admin"))
                .andExpect(jsonPath("$[0].nombreLiga").value("Liga de Desarrollo"))
                .andExpect(jsonPath("$[0].nombreClub").isEmpty());

        mockMvc.perform(get("/usuarios").param("q", "delegado").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].username").value("delegado"))
                .andExpect(jsonPath("$[0].nombreClub").value("Club Agrario Rocamora"))
                .andExpect(jsonPath("$[0].nombreLiga").isEmpty());

        mockMvc.perform(get("/usuarios/{id}", idUsuario("delegado")).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombreClub").value("Club Agrario Rocamora"))
                .andExpect(jsonPath("$.nombreLiga").isEmpty());

        mockMvc.perform(get("/usuarios/{id}", idUsuario("admin")).with(user("admin", "SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombreLiga").value("Liga de Desarrollo"))
                .andExpect(jsonPath("$.nombreClub").isEmpty());
    }

    @Test
    void usuarioConHistorialDeRolesApareceUnaSolaVezConRolVigente() throws Exception {
        Integer id = crearUsuarioFixture("it-hist", idClub, null, "DELEGADO");
        asignarRolFixture(id, "TESORERO", LocalDate.of(2024, 1, 1), LocalDate.of(2024, 12, 31));
        asignarRolFixture(id, "ENTRENADOR", LocalDate.of(2025, 1, 1), LocalDate.of(2025, 12, 31));

        mockMvc.perform(get("/usuarios").param("q", "it-hist").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].idUsuario").value(id))
                .andExpect(jsonPath("$[0].username").value("it-hist"))
                .andExpect(jsonPath("$[0].rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$[0].nombreClub").value("Club Agrario Rocamora"));

        mockMvc.perform(get("/usuarios").param("q", "it-hist").param("rol", "DELEGADO")
                        .with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/usuarios").param("q", "it-hist").param("rol", "TESORERO")
                        .with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/usuarios/{id}", id).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.historialRoles.length()").value(3));
    }

    @Test
    void proyeccionesHuerfanasDuplicadasPorUsernameSeColapsanSinModificarDatos() throws Exception {
        Integer idViejo = crearUsuarioConSub("IT-DUP", "sub-it-dup-viejo", idClub, null, "TESORERO");
        Integer idNuevo = crearUsuarioConSub("it-dup", "sub-it-dup-nuevo", idClub, null, "DELEGADO");
        assertThat(idNuevo).isGreaterThan(idViejo);

        List<Map<String, Object>> filasAntes = jdbcTemplate.queryForList("""
                SELECT id_usuario, keycloak_sub, username, email, nombre, apellido,
                       telefono, dni, activo, id_liga, id_club
                FROM usuario
                WHERE lower(username) = 'it-dup'
                ORDER BY id_usuario
                """);
        Integer usuariosUnicosClub = jdbcTemplate.queryForObject("""
                SELECT count(DISTINCT lower(username)) FROM usuario WHERE id_club = ?
                """, Integer.class, idClub);
        Integer filasFisicasClub = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM usuario WHERE id_club = ?", Integer.class, idClub);
        assertThat(filasFisicasClub).isEqualTo(usuariosUnicosClub + 1);

        mockMvc.perform(get("/usuarios").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(usuariosUnicosClub))
                .andExpect(jsonPath("$[*].username", not(hasItem("IT-DUP"))));

        mockMvc.perform(get("/usuarios").param("q", "it-dup").with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].idUsuario").value(idNuevo))
                .andExpect(jsonPath("$[0].username").value("it-dup"))
                .andExpect(jsonPath("$[0].rolVigente").value("DELEGADO"));

        mockMvc.perform(get("/usuarios").param("q", "it-dup").with(user("admin", "SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].idUsuario").value(idNuevo));

        mockMvc.perform(get("/usuarios/{id}", idNuevo).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("it-dup"))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"));
        mockMvc.perform(get("/usuarios/{id}", idViejo).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("IT-DUP"))
                .andExpect(jsonPath("$.rolVigente").value("TESORERO"));

        List<Map<String, Object>> filasDespues = jdbcTemplate.queryForList("""
                SELECT id_usuario, keycloak_sub, username, email, nombre, apellido,
                       telefono, dni, activo, id_liga, id_club
                FROM usuario
                WHERE lower(username) = 'it-dup'
                ORDER BY id_usuario
                """);
        assertThat(filasDespues).isEqualTo(filasAntes);
        assertThat(filasDespues).hasSize(2);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM usuario WHERE id_club = ?", Integer.class, idClub))
                .isEqualTo(filasFisicasClub);
    }

    @Test
    void dosRolesVigentesAccidentalesNoMultiplicanYEligenElMasReciente() throws Exception {
        Integer id = null;
        try {
            jdbcTemplate.execute("DROP INDEX IF EXISTS uq_usuario_rol_vigente");
            id = crearUsuarioFixture("it-dos-vigentes", idClub, null, "TESORERO");
            jdbcTemplate.update("""
                    UPDATE usuario_rol SET fecha_inicio = ? WHERE id_usuario = ?
                    """, LocalDate.of(2025, 1, 1), id);
            asignarRolFixture(id, "DELEGADO", LocalDate.of(2026, 1, 1), null);

            assertThat(jdbcTemplate.queryForObject("""
                    SELECT count(*) FROM usuario_rol WHERE id_usuario = ? AND fecha_fin IS NULL
                    """, Integer.class, id)).isEqualTo(2);

            mockMvc.perform(get("/usuarios").param("q", "it-dos-vigentes")
                            .with(user("admin-club", "ADMIN_CLUB")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].idUsuario").value(id))
                    .andExpect(jsonPath("$[0].rolVigente").value("DELEGADO"));

            mockMvc.perform(get("/usuarios").param("q", "it-dos-vigentes").param("rol", "TESORERO")
                            .with(user("admin-club", "ADMIN_CLUB")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(0));

            mockMvc.perform(get("/usuarios/{id}", id).with(user("admin-club", "ADMIN_CLUB")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                    .andExpect(jsonPath("$.historialRoles.length()").value(2));
        } finally {
            if (id != null) {
                jdbcTemplate.update("DELETE FROM usuario_rol WHERE id_usuario = ?", id);
                jdbcTemplate.update("DELETE FROM usuario_categoria WHERE id_usuario = ?", id);
                jdbcTemplate.update("DELETE FROM usuario WHERE id_usuario = ?", id);
            }
            jdbcTemplate.execute("""
                    CREATE UNIQUE INDEX IF NOT EXISTS uq_usuario_rol_vigente
                    ON usuario_rol (id_usuario) WHERE fecha_fin IS NULL
                    """);
        }
    }

    @Test
    void altaDeUsuarioDeClubSincronizaKeycloakYBase() throws Exception {
        when(keycloakAdminService.createUser(any())).thenReturn("sub-it-nuevo");

        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("it-nuevo", "DELEGADO"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("it-nuevo"))
                .andExpect(jsonPath("$.email").value("it-nuevo@it.local"))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.idClub").value(idClub))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.nombreClub").value("Club Agrario Rocamora"))
                .andExpect(jsonPath("$.nombreLiga").isEmpty())
                .andExpect(jsonPath("$.historialRoles[0].rol").value("DELEGADO"))
                .andExpect(jsonPath("$.historialRoles[0].fechaInicio").value(LocalDate.now().toString()))
                .andExpect(jsonPath("$.historialRoles[0].fechaFin").isEmpty())
                .andExpect(jsonPath("$.categorias").isEmpty())
                .andExpect(content().string(not(containsString("secreto123"))));

        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT id_liga, id_club, keycloak_sub, activo FROM usuario WHERE username = 'it-nuevo'");
        assertThat(row.get("id_liga")).isNull();
        assertThat(((Number) row.get("id_club")).intValue()).isEqualTo(idClub);
        assertThat(row.get("keycloak_sub")).isEqualTo("sub-it-nuevo");
        assertThat(row.get("activo")).isEqualTo(true);
        Integer vigentes = jdbcTemplate.queryForObject("""
                SELECT count(*) FROM usuario_rol ur
                JOIN rol r ON r.id_rol = ur.id_rol
                WHERE ur.id_usuario = (SELECT id_usuario FROM usuario WHERE username = 'it-nuevo')
                  AND ur.fecha_fin IS NULL AND r.nombre = 'DELEGADO'
                """, Integer.class);
        assertThat(vigentes).isEqualTo(1);

        ArgumentCaptor<KeycloakCreateUserCommand> captor = ArgumentCaptor.forClass(KeycloakCreateUserCommand.class);
        verify(keycloakAdminService).createUser(captor.capture());
        assertThat(captor.getValue().username()).isEqualTo("it-nuevo");
        assertThat(captor.getValue().email()).isEqualTo("it-nuevo@it.local");
        assertThat(captor.getValue().firstName()).isEqualTo("Test");
        assertThat(captor.getValue().lastName()).isEqualTo("User");
        assertThat(captor.getValue().initialPassword()).isEqualTo("secreto123");
        assertThat(captor.getValue().idClub()).isEqualTo(idClub);
        assertThat(captor.getValue().idLiga()).isNull();
        verify(keycloakAdminService).assignRealmRole("sub-it-nuevo", "DELEGADO");
        verify(keycloakAdminService, never()).deleteUser(anyString());
    }

    @Test
    void superadminPuedeCrearEnLigaOClubYSeValidaCoherenciaDeAlcance() throws Exception {
        when(keycloakAdminService.createUser(any())).thenReturn("sub-it-super");

        Map<String, Object> payloadLiga = crearPayload("it-super", "SUPERADMIN");
        payloadLiga.put("idLiga", idLiga);
        mockMvc.perform(post("/usuarios")
                        .with(user("admin", "SUPERADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(payloadLiga)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.idLiga").value(idLiga))
                .andExpect(jsonPath("$.idClub").isEmpty())
                .andExpect(jsonPath("$.nombreLiga").value("Liga de Desarrollo"))
                .andExpect(jsonPath("$.nombreClub").isEmpty());

        when(keycloakAdminService.createUser(any())).thenReturn("sub-it-club-ajeno");
        Map<String, Object> payloadClub = crearPayload("it-club-ajeno", "ADMIN_CLUB");
        payloadClub.put("idClub", idClubAjeno);
        mockMvc.perform(post("/usuarios")
                        .with(user("admin", "SUPERADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(payloadClub)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.idClub").value(idClubAjeno));

        Map<String, Object> malSuper = crearPayload("it-mal-super", "SUPERADMIN");
        malSuper.put("idClub", idClub);
        mockMvc.perform(post("/usuarios")
                        .with(user("admin", "SUPERADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(malSuper)))
                .andExpect(status().isUnprocessableEntity());

        Map<String, Object> sinAlcance = crearPayload("it-sin-alcance", "ADMIN_CLUB");
        mockMvc.perform(post("/usuarios")
                        .with(user("admin", "SUPERADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(sinAlcance)))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("it-escalate", "SUPERADMIN"))))
                .andExpect(status().isForbidden());

        Map<String, Object> otroClub = crearPayload("it-otro-club", "DELEGADO");
        otroClub.put("idClub", idClubAjeno);
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(otroClub)))
                .andExpect(status().isForbidden());

        Map<String, Object> otraLiga = crearPayload("it-otra-liga", "ADMIN_CLUB");
        otraLiga.put("idLiga", idLiga);
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(otraLiga)))
                .andExpect(status().isForbidden());
    }

    @Test
    void validacionesYConflictosDeAlta() throws Exception {
        Map<String, Object> sinUsername = crearPayload("it-x", "DELEGADO");
        sinUsername.remove("username");
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(sinUsername)))
                .andExpect(status().isBadRequest());

        Map<String, Object> malEmail = crearPayload("it-mail", "DELEGADO");
        malEmail.put("email", "no-es-email");
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(malEmail)))
                .andExpect(status().isBadRequest());

        Map<String, Object> passwordCorta = crearPayload("it-pass", "DELEGADO");
        passwordCorta.put("passwordInicial", "123");
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(passwordCorta)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("it-rol-malo", "OTRO_ROL"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("admin-club", "DELEGADO"))))
                .andExpect(status().isConflict());

        Map<String, Object> emailDuplicado = crearPayload("it-email-dup", "DELEGADO");
        emailDuplicado.put("email", "admin-club@clubes.local");
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(emailDuplicado)))
                .andExpect(status().isConflict());

        when(keycloakAdminService.createUser(any()))
                .thenThrow(new ConflictException("El usuario ya existe en Keycloak"));
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("it-conflict-kc", "DELEGADO"))))
                .andExpect(status().isConflict());
        verify(keycloakAdminService, never()).assignRealmRole(anyString(), anyString());
    }

    @Test
    void altaCompensaKeycloakSiFallaAsignacionOBase() throws Exception {
        when(keycloakAdminService.createUser(any())).thenReturn("sub-it-falla");
        doThrow(new UpstreamServiceException("fallo keycloak"))
                .when(keycloakAdminService).assignRealmRole("sub-it-falla", "DELEGADO");

        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("it-falla", "DELEGADO"))))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("bff_502"));
        verify(keycloakAdminService).deleteUser("sub-it-falla");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM usuario WHERE username = 'it-falla'", Integer.class)).isZero();

        // Falla de base despues de crear y asignar en Keycloak: la sub duplicada dispara DataIntegrityViolation.
        crearUsuarioFixture("it-dup-sub", idClub, null, "DELEGADO");
        when(keycloakAdminService.createUser(any())).thenReturn("sub-it-dup-sub");
        mockMvc.perform(post("/usuarios")
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(crearPayload("it-nuevo-db", "DELEGADO"))))
                .andExpect(status().isConflict());
        verify(keycloakAdminService).deleteUser("sub-it-dup-sub");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM usuario WHERE username = 'it-nuevo-db'", Integer.class)).isZero();
    }

    @Test
    void detalleMuestraHistorialYCategoriasYAplicaTenant() throws Exception {
        Integer id = crearUsuarioFixture("it-detalle", idClub, null, "DELEGADO");
        asignarCategoriaFixture(id, cccClub1, "DELEGADO");
        Integer idAjeno = crearUsuarioFixture("it-ajeno-det", idClubAjeno, null, "DELEGADO");

        mockMvc.perform(get("/usuarios/{id}", id).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("it-detalle"))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.nombreClub").value("Club Agrario Rocamora"))
                .andExpect(jsonPath("$.nombreLiga").isEmpty())
                .andExpect(jsonPath("$.historialRoles.length()").value(1))
                .andExpect(jsonPath("$.categorias.length()").value(1))
                .andExpect(jsonPath("$.categorias[0].idClubTemporadaCategoria").value(cccClub1))
                .andExpect(jsonPath("$.categorias[0].rolEnCategoria").value("DELEGADO"));

        mockMvc.perform(get("/usuarios/{id}", idAjeno).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/usuarios/{id}", idUsuario("admin")).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/usuarios/{id}", 999999).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isNotFound());
    }

    @Test
    void actualizarDatosYEstadoSincronizaKeycloakYEvitaAutoBloqueo() throws Exception {
        Integer id = crearUsuarioFixture("it-edit", idClub, null, "TESORERO");
        Map<String, Object> cambios = new LinkedHashMap<>();
        cambios.put("nombre", "Nuevo");
        cambios.put("email", "it-edit2@it.local");
        cambios.put("telefono", "3415551234");
        cambios.put("activo", false);

        mockMvc.perform(patch("/usuarios/{id}", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(cambios)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Nuevo"))
                .andExpect(jsonPath("$.email").value("it-edit2@it.local"))
                .andExpect(jsonPath("$.telefono").value("3415551234"))
                .andExpect(jsonPath("$.activo").value(false));

        verify(keycloakAdminService).updateUserProfile("sub-it-edit", "it-edit", "it-edit2@it.local", "Nuevo", "User");
        verify(keycloakAdminService).setUserEnabled("sub-it-edit", false);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT activo FROM usuario WHERE id_usuario = ?", Boolean.class, id)).isFalse();

        mockMvc.perform(patch("/usuarios/{id}", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("activo", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activo").value(true));
        verify(keycloakAdminService).setUserEnabled("sub-it-edit", true);

        Integer idAdminClub = idUsuario("admin-club");
        mockMvc.perform(patch("/usuarios/{id}", idAdminClub)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("activo", false))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("bff_422"));
        verify(keycloakAdminService, never()).setUserEnabled("sub-admin-club", false);

        mockMvc.perform(patch("/usuarios/{id}", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "tesorero"))))
                .andExpect(status().isConflict());
        assertThat(jdbcTemplate.queryForObject(
                "SELECT username FROM usuario WHERE id_usuario = ?", String.class, id)).isEqualTo("it-edit");

        Integer idAjeno = crearUsuarioFixture("it-ajeno-edit", idClubAjeno, null, "TESORERO");
        mockMvc.perform(patch("/usuarios/{id}", idAjeno)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("nombre", "Ajeno"))))
                .andExpect(status().isForbidden());

        Integer idFalla = crearUsuarioFixture("it-falla-edit", idClub, null, "TESORERO");
        doThrow(new ConflictException("perfil duplicado en keycloak"))
                .when(keycloakAdminService)
                .updateUserProfile("sub-it-falla-edit", "it-falla-edit", "it-falla-edit@it.local", "Cambio", "User");
        mockMvc.perform(patch("/usuarios/{id}", idFalla)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("nombre", "Cambio"))))
                .andExpect(status().isConflict());
        assertThat(jdbcTemplate.queryForObject(
                "SELECT nombre FROM usuario WHERE id_usuario = ?", String.class, idFalla)).isEqualTo("Test");
    }

    @Test
    void cambioDeRolPreservaHistorialYSincronizaKeycloakYCategorias() throws Exception {
        Integer id = crearUsuarioFixture("it-rol", idClub, null, "DELEGADO");
        asignarCategoriaFixture(id, cccClub1, "DELEGADO");

        mockMvc.perform(patch("/usuarios/{id}/rol", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "ENTRENADOR"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rolVigente").value("ENTRENADOR"))
                .andExpect(jsonPath("$.historialRoles.length()").value(2));

        verify(keycloakAdminService).removeRealmRole("sub-it-rol", "DELEGADO");
        verify(keycloakAdminService).assignRealmRole("sub-it-rol", "ENTRENADOR");
        Map<String, Object> delegado = jdbcTemplate.queryForMap("""
                SELECT ur.fecha_inicio, ur.fecha_fin
                FROM usuario_rol ur JOIN rol r ON r.id_rol = ur.id_rol
                WHERE ur.id_usuario = ? AND r.nombre = 'DELEGADO'
                """, id);
        assertThat(delegado.get("fecha_fin")).isNotNull();
        Integer vigentes = jdbcTemplate.queryForObject("""
                SELECT count(*) FROM usuario_rol ur JOIN rol r ON r.id_rol = ur.id_rol
                WHERE ur.id_usuario = ? AND ur.fecha_fin IS NULL AND r.nombre = 'ENTRENADOR'
                """, Integer.class, id);
        assertThat(vigentes).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("""
                SELECT rol_en_categoria FROM usuario_categoria WHERE id_usuario = ?
                """, String.class, id)).isEqualTo("ENTRENADOR");

        mockMvc.perform(patch("/usuarios/{id}/rol", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "TESORERO"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rolVigente").value("TESORERO"));
        verify(keycloakAdminService).removeRealmRole("sub-it-rol", "ENTRENADOR");
        verify(keycloakAdminService).assignRealmRole("sub-it-rol", "TESORERO");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM usuario_categoria WHERE id_usuario = ?", Integer.class, id)).isZero();

        mockMvc.perform(patch("/usuarios/{id}/rol", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "TESORERO"))))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(patch("/usuarios/{id}/rol", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "INVALIDO"))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch("/usuarios/{id}/rol", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "SUPERADMIN"))))
                .andExpect(status().isForbidden());

        Integer idAdminClub = idUsuario("admin-club");
        mockMvc.perform(patch("/usuarios/{id}/rol", idAdminClub)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "TESORERO"))))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbcTemplate.queryForObject("""
                SELECT r.nombre FROM usuario_rol ur JOIN rol r ON r.id_rol = ur.id_rol
                WHERE ur.id_usuario = ? AND ur.fecha_fin IS NULL
                """, String.class, idAdminClub)).isEqualTo("ADMIN_CLUB");

        Integer idFalla = crearUsuarioFixture("it-rol-falla", idClub, null, "DELEGADO");
        doThrow(new UpstreamServiceException("fallo al asignar"))
                .when(keycloakAdminService).assignRealmRole("sub-it-rol-falla", "ENTRENADOR");
        mockMvc.perform(patch("/usuarios/{id}/rol", idFalla)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("rol", "ENTRENADOR"))))
                .andExpect(status().isBadGateway());
        verify(keycloakAdminService).assignRealmRole("sub-it-rol-falla", "DELEGADO");
        assertThat(jdbcTemplate.queryForObject("""
                SELECT r.nombre FROM usuario_rol ur JOIN rol r ON r.id_rol = ur.id_rol
                WHERE ur.id_usuario = ? AND ur.fecha_fin IS NULL
                """, String.class, idFalla)).isEqualTo("DELEGADO");
    }

    @Test
    void categoriasSeListanAsignanYValidan() throws Exception {
        Integer id = crearUsuarioFixture("it-cat", idClub, null, "DELEGADO");
        Integer idEntrenador = crearUsuarioFixture("it-cat-ent", idClub, null, "ENTRENADOR");
        Integer idTesorero = crearUsuarioFixture("it-cat-tes", idClub, null, "TESORERO");
        Integer idAjeno = crearUsuarioFixture("it-cat-ajeno", idClubAjeno, null, "DELEGADO");

        mockMvc.perform(get("/usuarios/{id}/categorias", id).with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.asignadas").isEmpty())
                .andExpect(jsonPath("$.disponibles[?(@.idClubTemporadaCategoria == " + cccClub1 + ")]").exists())
                .andExpect(jsonPath("$.disponibles[0].categoria").value("2010"));

        mockMvc.perform(put("/usuarios/{id}/categorias", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(Map.of("idClubTemporadaCategoria", cccClub1))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.asignadas.length()").value(1))
                .andExpect(jsonPath("$.asignadas[0].idClubTemporadaCategoria").value(cccClub1))
                .andExpect(jsonPath("$.asignadas[0].rolEnCategoria").value("DELEGADO"));

        assertThat(jdbcTemplate.queryForObject("""
                SELECT rol_en_categoria FROM usuario_categoria WHERE id_usuario = ?
                """, String.class, id)).isEqualTo("DELEGADO");

        mockMvc.perform(put("/usuarios/{id}/categorias", idEntrenador)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(Map.of(
                                "idClubTemporadaCategoria", cccClub1,
                                "rolEnCategoria", "ENTRENADOR"))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.asignadas[0].rolEnCategoria").value("ENTRENADOR"));

        mockMvc.perform(put("/usuarios/{id}/categorias", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(Map.of(
                                "idClubTemporadaCategoria", cccClub1,
                                "rolEnCategoria", "ENTRENADOR"))))))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(put("/usuarios/{id}/categorias", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(
                                Map.of("idClubTemporadaCategoria", cccClub1),
                                Map.of("idClubTemporadaCategoria", cccClub1))))))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(put("/usuarios/{id}/categorias", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(Map.of("idClubTemporadaCategoria", cccClubAjeno))))))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(put("/usuarios/{id}/categorias", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(Map.of("idClubTemporadaCategoria", 999999))))))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/usuarios/{id}/categorias", idTesorero)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of(Map.of("idClubTemporadaCategoria", cccClub1))))))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(put("/usuarios/{id}/categorias", id)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.asignadas").isEmpty());
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM usuario_categoria WHERE id_usuario = ?", Integer.class, id)).isZero();

        mockMvc.perform(get("/usuarios/{id}/categorias", idAjeno)
                        .with(user("admin-club", "ADMIN_CLUB")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/usuarios/{id}/categorias", idAjeno)
                        .with(user("admin-club", "ADMIN_CLUB"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("categorias", List.of()))))
                .andExpect(status().isForbidden());
    }
}
