package com.clubes.backend.auth;

import com.clubes.backend.error.ConflictException;
import com.clubes.backend.error.ResourceNotFoundException;
import com.clubes.backend.keycloak.KeycloakAdminService;
import com.clubes.backend.security.TenantContext;
import com.clubes.backend.security.TenantContextHolder;
import java.util.List;
import java.util.Objects;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

/**
 * Arma la respuesta de {@code GET /auth/me} a partir del {@link TenantContext} ya resuelto por el
 * request y de la fila del usuario en la base. Tambien resuelve la actualizacion parcial del
 * perfil propio ({@code PATCH /auth/me}).
 */
@Service
public class CurrentUserService {

    private static final Logger log = LoggerFactory.getLogger(CurrentUserService.class);
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private static final String SQL_FIND_USER_BY_SUB = """
            SELECT u.id_usuario,
                   u.username,
                   u.nombre,
                   u.apellido,
                   u.email,
                   u.telefono,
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
            rs.getString("telefono"),
            rs.getBoolean("activo"),
            rs.getString("rol"),
            rs.getString("nombre_liga"),
            rs.getString("nombre_club")
    );

    private final JdbcTemplate jdbcTemplate;
    private final KeycloakAdminService keycloakAdminService;
    private final TransactionTemplate transactionTemplate;

    public CurrentUserService(
            JdbcTemplate jdbcTemplate,
            KeycloakAdminService keycloakAdminService,
            PlatformTransactionManager transactionManager
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.keycloakAdminService = keycloakAdminService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    public AuthMeResponse getCurrentUser() {
        TenantContext context = TenantContextHolder.require();
        UsuarioRow row = findCurrentUser(context);
        return toResponse(row, context, row.nombre(), row.apellido(), row.email(), row.telefono());
    }

    public AuthMeResponse actualizarPerfil(ActualizarPerfilRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("El cuerpo de la solicitud es obligatorio");
        }

        TenantContext context = TenantContextHolder.require();
        UsuarioRow actual = findCurrentUser(context);

        String nombre = request.nombre() != null
                ? requiredField(request.nombre(), "El nombre es obligatorio", 100)
                : actual.nombre();
        String apellido = request.apellido() != null
                ? requiredField(request.apellido(), "El apellido es obligatorio", 100)
                : actual.apellido();
        String email = request.email() != null
                ? requiredField(request.email(), "El email es obligatorio", 150)
                : actual.email();
        if (request.email() != null) {
            validateEmail(email);
        }
        String telefono = request.telefono() != null
                ? optionalField(request.telefono(), "El telefono no puede superar los 30 caracteres", 30)
                : actual.telefono();

        if (!Objects.equals(email, actual.email())
                && exists("SELECT count(*) FROM usuario WHERE id_usuario <> ? AND lower(email) = lower(?)",
                actual.idUsuario(), email)) {
            throw new ConflictException("El email ya existe");
        }

        boolean profileChanged = !Objects.equals(nombre, actual.nombre())
                || !Objects.equals(apellido, actual.apellido())
                || !Objects.equals(email, actual.email());
        boolean phoneChanged = !Objects.equals(telefono, actual.telefono());

        try {
            if (profileChanged) {
                keycloakAdminService.updateUserProfile(
                        context.keycloakSub(), actual.username(), email, nombre, apellido);
            }
            if (profileChanged || phoneChanged) {
                transactionTemplate.execute(status -> {
                    jdbcTemplate.update("""
                            UPDATE usuario
                            SET nombre = ?, apellido = ?, email = ?, telefono = ?
                            WHERE id_usuario = ? AND keycloak_sub = ?
                            """, nombre, apellido, email, telefono, actual.idUsuario(), context.keycloakSub());
                    return null;
                });
            }
        } catch (RuntimeException ex) {
            if (profileChanged) {
                restoreProfileSafely(context.keycloakSub(), actual);
            }
            throw ex;
        }

        return toResponse(actual, context, nombre, apellido, email, telefono);
    }

    private UsuarioRow findCurrentUser(TenantContext context) {
        List<UsuarioRow> results = jdbcTemplate.query(SQL_FIND_USER_BY_SUB, ROW_MAPPER, context.keycloakSub());
        if (results.isEmpty()) {
            throw new ResourceNotFoundException("Usuario autenticado no encontrado");
        }
        return results.getFirst();
    }

    private AuthMeResponse toResponse(
            UsuarioRow row,
            TenantContext context,
            String nombre,
            String apellido,
            String email,
            String telefono
    ) {
        return new AuthMeResponse(
                row.idUsuario(),
                row.username(),
                nombre,
                apellido,
                email,
                telefono,
                row.rol(),
                context.idLiga(),
                context.idClub(),
                row.nombreLiga(),
                row.nombreClub(),
                row.activo()
        );
    }

    private void restoreProfileSafely(String keycloakSub, UsuarioRow actual) {
        try {
            keycloakAdminService.updateUserProfile(
                    keycloakSub, actual.username(), actual.email(), actual.nombre(), actual.apellido());
        } catch (RuntimeException ex) {
            log.warn("No se pudo compensar el perfil en Keycloak {}: {}", keycloakSub, ex.getMessage());
        }
    }

    private boolean exists(String sql, Object... args) {
        Long count = jdbcTemplate.queryForObject(sql, Long.class, args);
        return count != null && count > 0;
    }

    private static String requiredField(String value, String message, int maxLength) {
        if (!StringUtils.hasText(value)) {
            throw new IllegalArgumentException(message);
        }
        String normalized = value.trim();
        if (normalized.length() > maxLength) {
            throw new IllegalArgumentException(message + " (maximo " + maxLength + " caracteres)");
        }
        return normalized;
    }

    private static String optionalField(String value, String message, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String normalized = value.trim();
        if (normalized.length() > maxLength) {
            throw new IllegalArgumentException(message);
        }
        return normalized;
    }

    private static void validateEmail(String email) {
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException("El email no tiene un formato valido");
        }
    }

    private record UsuarioRow(
            Integer idUsuario,
            String username,
            String nombre,
            String apellido,
            String email,
            String telefono,
            boolean activo,
            String rol,
            String nombreLiga,
            String nombreClub
    ) {
    }
}
