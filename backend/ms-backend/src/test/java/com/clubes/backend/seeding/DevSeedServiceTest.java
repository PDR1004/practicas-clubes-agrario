package com.clubes.backend.seeding;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.clubes.backend.AbstractPostgresIT;
import com.clubes.backend.keycloak.KeycloakAdminService;
import com.clubes.backend.keycloak.KeycloakUserProfile;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/**
 * La semilla debe poder correrse dos veces seguidas sin duplicar filas ni romper restricciones
 * (por ejemplo el indice unico del cargo vigente o el de temporada activa), y debe proyectar la
 * identidad real de Keycloak sin pisar datos de negocio locales.
 */
@Transactional
class DevSeedServiceTest extends AbstractPostgresIT {

    private static final Map<String, KeycloakUserProfile> PERFILES_KEYCLOAK = Map.of(
            "admin", new KeycloakUserProfile(
                    "sub-admin", "admin", "superadmin@clubes.local", "Super", "Admin"),
            "admin-club", new KeycloakUserProfile(
                    "sub-admin-club", "admin-club", "admin.club@clubes.local", "Admin", "Club"),
            "tesorero", new KeycloakUserProfile(
                    "sub-tesorero", "tesorero", "tesorero@clubes.local", "Tesorero", "Club"),
            "delegado", new KeycloakUserProfile(
                    "sub-delegado", "delegado", "delegado@clubes.local", "Delegado", "Categoria"),
            "entrenador", new KeycloakUserProfile(
                    "sub-entrenador", "entrenador", "entrenador@clubes.local", "Entrenador", "Categoria"));

    @Autowired
    DevSeedService seedService;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @MockitoBean
    KeycloakAdminService keycloakAdminService;

    @BeforeEach
    void stubeKeycloak() {
        when(keycloakAdminService.findUserByUsername(anyString()))
                .thenAnswer(invocation -> Optional.ofNullable(
                        PERFILES_KEYCLOAK.get(invocation.getArgument(0, String.class))));
    }

    @Test
    void siembraDosVecesSinDuplicar() {
        Map<String, Integer> primera = seedService.execute();
        Map<String, Integer> segunda = seedService.execute();

        assertThat(segunda).isEqualTo(primera);
        assertThat(segunda)
                .containsEntry("liga", 1)
                .containsEntry("club", 1)
                .containsEntry("temporada", 1)
                .containsEntry("categoria", 2)
                .containsEntry("club_temporada_categoria", 1)
                .containsEntry("usuario", 5)
                .containsEntry("usuario_rol", 5);
    }

    @Test
    void siembraCopiaLaIdentidadRealDesdeKeycloak() {
        seedService.execute();

        for (KeycloakUserProfile esperado : PERFILES_KEYCLOAK.values()) {
            Map<String, Object> fila = jdbcTemplate.queryForMap("""
                    select username, email, nombre, apellido, keycloak_sub
                    from usuario
                    where keycloak_sub = ?
                    """, esperado.id());

            assertThat(fila)
                    .containsEntry("username", esperado.username())
                    .containsEntry("email", esperado.email())
                    .containsEntry("nombre", esperado.firstName())
                    .containsEntry("apellido", esperado.lastName())
                    .containsEntry("keycloak_sub", esperado.id());
        }

        // Los emails del seed anterior no deben quedar persistidos para admin ni admin-club.
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from usuario where email = 'admin@clubes.local'", Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from usuario where email = 'admin-club@clubes.local'", Integer.class)).isZero();
    }

    @Test
    void vinculaLosCincoUsuariosSemillaPorKeycloakSubConSuRolVigente() {
        seedService.execute();

        List<Map<String, Object>> filas = jdbcTemplate.queryForList("""
                select u.username, u.keycloak_sub, r.nombre as rol
                from usuario u
                join usuario_rol ur on ur.id_usuario = u.id_usuario and ur.fecha_fin is null
                join rol r on r.id_rol = ur.id_rol
                """);

        assertThat(filas).hasSize(5);
        Map<String, String> subPorUsername = filas.stream().collect(java.util.stream.Collectors.toMap(
                fila -> (String) fila.get("username"),
                fila -> (String) fila.get("keycloak_sub")));
        assertThat(subPorUsername).containsExactlyInAnyOrderEntriesOf(PERFILES_KEYCLOAK.values().stream()
                .collect(java.util.stream.Collectors.toMap(
                        KeycloakUserProfile::username,
                        KeycloakUserProfile::id)));

        Map<String, String> rolPorUsername = filas.stream().collect(java.util.stream.Collectors.toMap(
                fila -> (String) fila.get("username"),
                fila -> (String) fila.get("rol")));
        assertThat(rolPorUsername).containsExactlyInAnyOrderEntriesOf(Map.of(
                "admin", "SUPERADMIN",
                "admin-club", "ADMIN_CLUB",
                "tesorero", "TESORERO",
                "delegado", "DELEGADO",
                "entrenador", "ENTRENADOR"));
    }

    @Test
    void segundaEjecucionActualizaIdentidadSiCambiaEnKeycloakSinCambiarIdNiKeycloakSub() {
        seedService.execute();
        Integer idAntes = jdbcTemplate.queryForObject(
                "select id_usuario from usuario where keycloak_sub = ?", Integer.class, "sub-admin");

        when(keycloakAdminService.findUserByUsername("admin")).thenReturn(Optional.of(new KeycloakUserProfile(
                "sub-admin",
                "admin.renombrado",
                "superadmin.nuevo@clubes.local",
                "Super Nuevo",
                "Admin Nuevo")));

        Map<String, Integer> segunda = seedService.execute();

        assertThat(segunda)
                .containsEntry("usuario", 5)
                .containsEntry("usuario_rol", 5);

        Map<String, Object> fila = jdbcTemplate.queryForMap("""
                select id_usuario, keycloak_sub, username, email, nombre, apellido
                from usuario
                where keycloak_sub = ?
                """, "sub-admin");
        assertThat(fila)
                .containsEntry("keycloak_sub", "sub-admin")
                .containsEntry("username", "admin.renombrado")
                .containsEntry("email", "superadmin.nuevo@clubes.local")
                .containsEntry("nombre", "Super Nuevo")
                .containsEntry("apellido", "Admin Nuevo");
        assertThat(((Number) fila.get("id_usuario")).intValue()).isEqualTo(idAntes);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from usuario where username = 'admin'", Integer.class)).isZero();
    }

    @Test
    void segundaEjecucionNoSobrescribeDatosDeNegocioNiRelaciones() {
        seedService.execute();

        Integer idDelegado = jdbcTemplate.queryForObject(
                "select id_usuario from usuario where keycloak_sub = ?", Integer.class, "sub-delegado");
        Integer idRolTesorero = jdbcTemplate.queryForObject(
                "select id_rol from rol where nombre = 'TESORERO'", Integer.class);
        Integer idCtc = jdbcTemplate.queryForObject(
                "select id_club_temporada_categoria from club_temporada_categoria limit 1", Integer.class);

        // Creamos otro club para verificar que la semilla no pisa el alcance institucional existente.
        Long idLigaPrueba = jdbcTemplate.queryForObject("""
                insert into liga (nombre, provincia, activa)
                values (?, ?, true)
                returning id_liga
                """, Long.class, "Liga prueba preservacion", "Entre Rios");
        Long idClubPrueba = jdbcTemplate.queryForObject("""
                insert into club (id_liga, nombre, cuit, domicilio, activo)
                values (?, ?, ?, ?, true)
                returning id_club
                """, Long.class, idLigaPrueba, "Club prueba preservacion", "30-99999999-9", "Rocamora");

        jdbcTemplate.update("""
                update usuario
                set telefono = ?, dni = ?, activo = false, id_club = ?, id_liga = null
                where id_usuario = ?
                """, "3415551234", "30111222", idClubPrueba, idDelegado);
        jdbcTemplate.update("""
                insert into usuario_categoria (id_usuario, id_club_temporada_categoria, rol_en_categoria)
                values (?, ?, ?)
                """, idDelegado, idCtc, "DELEGADO");
        jdbcTemplate.update("""
                insert into usuario_rol (id_usuario, id_rol, fecha_inicio, fecha_fin)
                values (?, ?, ?, ?)
                """, idDelegado, idRolTesorero, LocalDate.of(2025, 1, 1), LocalDate.of(2025, 12, 31));

        List<Map<String, Object>> rolesAntes = jdbcTemplate.queryForList("""
                select id_rol, fecha_inicio, fecha_fin
                from usuario_rol
                where id_usuario = ?
                order by fecha_inicio
                """, idDelegado);

        // Cambia la identidad en Keycloak: solo esa proyeccion debe refrescarse.
        when(keycloakAdminService.findUserByUsername("delegado")).thenReturn(Optional.of(new KeycloakUserProfile(
                "sub-delegado",
                "delegado.nuevo",
                "delegado.nuevo@clubes.local",
                "Delegado Nuevo",
                "Categoria Nueva")));

        seedService.execute();

        Map<String, Object> usuario = jdbcTemplate.queryForMap("""
                select id_liga, id_club, keycloak_sub, username, email, nombre, apellido,
                       telefono, dni, activo
                from usuario
                where keycloak_sub = ?
                """, "sub-delegado");
        assertThat(usuario.get("id_liga")).isNull();
        assertThat(usuario)
                .containsEntry("keycloak_sub", "sub-delegado")
                .containsEntry("username", "delegado.nuevo")
                .containsEntry("email", "delegado.nuevo@clubes.local")
                .containsEntry("nombre", "Delegado Nuevo")
                .containsEntry("apellido", "Categoria Nueva")
                .containsEntry("telefono", "3415551234")
                .containsEntry("dni", "30111222")
                .containsEntry("activo", false);
        assertThat(((Number) usuario.get("id_club")).longValue()).isEqualTo(idClubPrueba);

        assertThat(jdbcTemplate.queryForObject("""
                select count(*)
                from usuario_categoria
                where id_usuario = ? and id_club_temporada_categoria = ?
                  and rol_en_categoria = 'DELEGADO'
                """, Integer.class, idDelegado, idCtc)).isEqualTo(1);

        List<Map<String, Object>> rolesDespues = jdbcTemplate.queryForList("""
                select id_rol, fecha_inicio, fecha_fin
                from usuario_rol
                where id_usuario = ?
                order by fecha_inicio
                """, idDelegado);
        assertThat(rolesDespues).isEqualTo(rolesAntes);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from usuario_rol", Integer.class)).isEqualTo(6);
    }

    @Test
    void usuarioAdminFaltanteEnKeycloakFallaConErrorControladoYDescriptivo() {
        when(keycloakAdminService.findUserByUsername("admin")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> seedService.execute())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("admin")
                .hasMessageContaining("Keycloak")
                .hasMessageContaining("realm");
    }

    @Test
    void usuarioAdminClubFaltanteEnKeycloakFallaConErrorControladoYDescriptivo() {
        when(keycloakAdminService.findUserByUsername("admin-club")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> seedService.execute())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("admin-club")
                .hasMessageContaining("Keycloak")
                .hasMessageContaining("realm");
    }

    @Test
    void usernameDuplicadoLocalConOtroKeycloakSubFallaSinInsertarFilasNuevas() {
        seedService.execute();
        Integer usuariosAntes = jdbcTemplate.queryForObject("select count(*) from usuario", Integer.class);
        jdbcTemplate.update("""
                insert into usuario (id_club, keycloak_sub, username, email, nombre, apellido, activo)
                values ((select id_club from club limit 1), 'sub-huerfano-username',
                        'TESORERO', 'huerfano.username@clubes.local', 'Huerfano', 'Local', true)
                """);
        when(keycloakAdminService.findUserByUsername("tesorero")).thenReturn(Optional.of(new KeycloakUserProfile(
                "sub-tesorero-reimportado",
                "tesorero",
                "nuevo.tesorero@clubes.local",
                "Tesorero",
                "Reimportado")));

        assertThatThrownBy(() -> seedService.execute())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("username")
                .hasMessageContaining("desincronizada")
                .hasMessageContaining("Keycloak")
                .hasMessageContaining("reconciliacion");

        assertThat(jdbcTemplate.queryForObject("select count(*) from usuario", Integer.class))
                .isEqualTo(usuariosAntes + 1);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from usuario where keycloak_sub = 'sub-tesorero-reimportado'",
                Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject("""
                select count(*) from usuario
                where keycloak_sub = 'sub-huerfano-username' and username = 'TESORERO'
                """, Integer.class)).isEqualTo(1);
    }

    @Test
    void emailDuplicadoLocalConOtroKeycloakSubFallaSinInsertarFilasNuevas() {
        seedService.execute();
        Integer usuariosAntes = jdbcTemplate.queryForObject("select count(*) from usuario", Integer.class);
        jdbcTemplate.update("""
                insert into usuario (id_club, keycloak_sub, username, email, nombre, apellido, activo)
                values ((select id_club from club limit 1), 'sub-huerfano-email',
                        'otro.huerfano', 'TESORERO@CLUBES.LOCAL', 'Huerfano', 'Local', true)
                """);
        when(keycloakAdminService.findUserByUsername("tesorero")).thenReturn(Optional.of(new KeycloakUserProfile(
                "sub-tesorero-reimportado-email",
                "tesorero.nuevo",
                "Tesorero@Clubes.Local",
                "Tesorero",
                "Reimportado")));

        assertThatThrownBy(() -> seedService.execute())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("email")
                .hasMessageContaining("desincronizada")
                .hasMessageContaining("Keycloak")
                .hasMessageContaining("reconciliacion");

        assertThat(jdbcTemplate.queryForObject("select count(*) from usuario", Integer.class))
                .isEqualTo(usuariosAntes + 1);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from usuario where keycloak_sub = 'sub-tesorero-reimportado-email'",
                Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject("""
                select count(*) from usuario
                where keycloak_sub = 'sub-huerfano-email' and username = 'otro.huerfano'
                """, Integer.class)).isEqualTo(1);
    }

    @Test
    void elAlcanceInstitucionalRespetaElCheckDeLaBase() {
        seedService.execute();

        Integer enLiga = jdbcTemplate.queryForObject(
                "select count(*) from usuario where id_liga is not null", Integer.class);
        Integer enClub = jdbcTemplate.queryForObject(
                "select count(*) from usuario where id_club is not null", Integer.class);
        Integer conCargoVigente = jdbcTemplate.queryForObject(
                "select count(*) from usuario_rol where fecha_fin is null", Integer.class);

        assertThat(enLiga).isEqualTo(1);
        assertThat(enClub).isEqualTo(4);
        assertThat(conCargoVigente).isEqualTo(5);
    }

    @Test
    void elCatalogoDeRolesTieneLosCincoCanonicos() {
        Integer cantidad = jdbcTemplate.queryForObject("""
                select count(*)
                from rol
                where nombre in ('SUPERADMIN', 'ADMIN_CLUB', 'TESORERO', 'DELEGADO', 'ENTRENADOR')
                """, Integer.class);

        assertThat(cantidad).isEqualTo(5);
    }
}
