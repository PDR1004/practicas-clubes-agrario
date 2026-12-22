package com.clubes.backend.auth;

import com.clubes.backend.error.ResourceNotFoundException;
import com.clubes.backend.security.TenantContext;
import com.clubes.backend.security.TenantContextHolder;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

/**
 * Arma la respuesta de {@code GET /auth/me} a partir del {@link TenantContext} ya resuelto por el
 * request y de la fila del usuario en la base.
 */
@Service
public class CurrentUserService {

    private static final String SQL_FIND_USER_BY_SUB = """
            SELECT u.id_usuario,
                   u.username,
                   u.nombre,
                   u.apellido,
                   u.email,
                   u.activo,
                   r.nombre AS rol,
                   l.nombre AS nombre_liga,
                   c.nombre AS nombre_club
            FROM usuario u
            LEFT JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario AND ur.fecha_fin IS NULL
            LEFT JOIN rol r ON r.id_rol = ur.id_rol
            LEFT JOIN liga l ON l.id_liga = u.id_liga
            LEFT JOIN club c ON c.id_club = u.id_club
            WHERE u.keycloak_sub = ?
            """;

    private static final RowMapper<UsuarioRow> ROW_MAPPER = (rs, rowNum) -> new UsuarioRow(
            (Integer) rs.getObject("id_usuario"),
            rs.getString("username"),
            rs.getString("nombre"),
            rs.getString("apellido"),
            rs.getString("email"),
            rs.getBoolean("activo"),
            rs.getString("rol"),
            rs.getString("nombre_liga"),
            rs.getString("nombre_club")
    );

    private final JdbcTemplate jdbcTemplate;

    public CurrentUserService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public AuthMeResponse getCurrentUser() {
        TenantContext context = TenantContextHolder.require();
        List<UsuarioRow> results = jdbcTemplate.query(SQL_FIND_USER_BY_SUB, ROW_MAPPER, context.keycloakSub());
        if (results.isEmpty()) {
            throw new ResourceNotFoundException("Usuario autenticado no encontrado");
        }
        UsuarioRow row = results.getFirst();
        return new AuthMeResponse(
                row.idUsuario(),
                row.username(),
                row.nombre(),
                row.apellido(),
                row.email(),
                row.rol(),
                context.idLiga(),
                context.idClub(),
                row.nombreLiga(),
                row.nombreClub(),
                row.activo()
        );
    }

    private record UsuarioRow(
            Integer idUsuario,
            String username,
            String nombre,
            String apellido,
            String email,
            boolean activo,
            String rol,
            String nombreLiga,
            String nombreClub
    ) {
    }
}
