package com.clubes.backend.seeding;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.clubes.backend.AbstractPostgresIT;
import com.clubes.backend.keycloak.KeycloakAdminService;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * La semilla debe poder correrse dos veces seguidas sin duplicar filas ni romper restricciones
 * (por ejemplo el indice unico del cargo vigente o el de temporada activa).
 */
class DevSeedServiceTest extends AbstractPostgresIT {

    @Autowired
    DevSeedService seedService;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @MockitoBean
    KeycloakAdminService keycloakAdminService;

    private void stubeKeycloak() {
        when(keycloakAdminService.findUserIdByUsername(anyString()))
                .thenAnswer(invocation -> Optional.of("sub-" + invocation.getArgument(0)));
    }

    @Test
    void siembraDosVecesSinDuplicar() {
        stubeKeycloak();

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
    void elAlcanceInstitucionalRespetaElCheckDeLaBase() {
        stubeKeycloak();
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
