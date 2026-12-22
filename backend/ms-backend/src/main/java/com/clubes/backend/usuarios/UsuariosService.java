package com.clubes.backend.usuarios;

import com.clubes.backend.error.BusinessRuleException;
import com.clubes.backend.error.ConflictException;
import com.clubes.backend.error.ResourceNotFoundException;
import com.clubes.backend.keycloak.KeycloakAdminService;
import com.clubes.backend.keycloak.KeycloakCreateUserCommand;
import com.clubes.backend.security.TenantContext;
import com.clubes.backend.security.TenantContextHolder;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

@Service
public class UsuariosService {

    private static final Logger log = LoggerFactory.getLogger(UsuariosService.class);

    private static final Set<String> ROLES = Set.of(
            "SUPERADMIN", "ADMIN_CLUB", "TESORERO", "DELEGADO", "ENTRENADOR");
    private static final Set<String> CATEGORY_ROLES = Set.of("DELEGADO", "ENTRENADOR");
    private static final Set<String> ADMIN_ROLES = Set.of("SUPERADMIN", "ADMIN_CLUB");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private static final String SELECT_USUARIO = """
            SELECT u.id_usuario,
                   u.id_liga,
                   u.id_club,
                   u.keycloak_sub,
                   u.username,
                   u.email,
                   u.nombre,
                   u.apellido,
                   u.telefono,
                   u.dni,
                   u.activo,
                   r.nombre AS rol_vigente,
                   l.nombre AS nombre_liga,
                   c.nombre AS nombre_club
            FROM usuario u
            LEFT JOIN LATERAL (
                SELECT ur.id_rol
                FROM usuario_rol ur
                WHERE ur.id_usuario = u.id_usuario
                  AND ur.fecha_fin IS NULL
                ORDER BY ur.fecha_inicio DESC, ur.id_rol DESC
                LIMIT 1
            ) ur_vigente ON TRUE
            LEFT JOIN rol r ON r.id_rol = ur_vigente.id_rol
            LEFT JOIN liga l ON l.id_liga = u.id_liga
            LEFT JOIN club c ON c.id_club = u.id_club
            """;

    private static final RowMapper<UsuarioRow> USUARIO_MAPPER = (rs, rowNum) -> new UsuarioRow(
            rs.getInt("id_usuario"),
            (Integer) rs.getObject("id_liga"),
            (Integer) rs.getObject("id_club"),
            rs.getString("keycloak_sub"),
            rs.getString("username"),
            rs.getString("email"),
            rs.getString("nombre"),
            rs.getString("apellido"),
            rs.getString("telefono"),
            rs.getString("dni"),
            rs.getBoolean("activo"),
            rs.getString("rol_vigente"),
            rs.getString("nombre_liga"),
            rs.getString("nombre_club")
    );

    private static final RowMapper<CategoriaAsignadaResponse> CATEGORIA_ASIGNADA_MAPPER = (rs, rowNum) -> {
        Integer idTemporada = (Integer) rs.getObject("id_temporada");
        Integer anioTemporada = (Integer) rs.getObject("anio_temporada");
        return new CategoriaAsignadaResponse(
                (Integer) rs.getObject("id_club_temporada_categoria"),
                idTemporada,
                anioTemporada,
                rs.getBoolean("temporada_activa"),
                (Integer) rs.getObject("id_categoria"),
                rs.getString("categoria"),
                rs.getBoolean("activa"),
                rs.getString("rol_en_categoria")
        );
    };

    private static final RowMapper<CategoriaDisponibleResponse> CATEGORIA_DISPONIBLE_MAPPER = (rs, rowNum) -> new CategoriaDisponibleResponse(
            (Integer) rs.getObject("id_club_temporada_categoria"),
            (Integer) rs.getObject("id_temporada"),
            (Integer) rs.getObject("anio_temporada"),
            rs.getBoolean("temporada_activa"),
            (Integer) rs.getObject("id_categoria"),
            rs.getString("categoria"),
            rs.getBoolean("activa")
    );

    private final JdbcTemplate jdbcTemplate;
    private final KeycloakAdminService keycloakAdminService;
    private final TransactionTemplate transactionTemplate;

    public UsuariosService(
            JdbcTemplate jdbcTemplate,
            KeycloakAdminService keycloakAdminService,
            PlatformTransactionManager transactionManager
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.keycloakAdminService = keycloakAdminService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    public List<UsuarioResumenResponse> listar(String rol, Boolean activo, String q) {
        TenantContext context = TenantContextHolder.require();
        String rolFiltro = StringUtils.hasText(rol) ? normalizeRol(rol) : null;

        StringBuilder sql = new StringBuilder(SELECT_USUARIO).append(" WHERE 1 = 1");
        // Excluye proyecciones locales huérfanas repetidas por username: conserva solo la
        // fila de mayor id_usuario por lower(username) (los username NULL no se colapsan
        // entre sí). Es una regla de lectura: no borra ni modifica datos.
        sql.append(" AND NOT EXISTS ("
                + " SELECT 1"
                + " FROM usuario duplicado"
                + " WHERE duplicado.username IS NOT NULL"
                + " AND lower(duplicado.username) = lower(u.username)"
                + " AND duplicado.id_usuario > u.id_usuario)");
        List<Object> params = new ArrayList<>();
        if (!context.isSuperAdmin()) {
            if (!context.hasClubScope()) {
                throw new AccessDeniedException("El usuario autenticado no posee alcance de club");
            }
            sql.append(" AND u.id_club = ?");
            params.add(context.idClub());
        }
        if (rolFiltro != null) {
            // r proviene del LEFT JOIN LATERAL: filtra por el rol vigente único, sin multiplicar filas.
            sql.append(" AND r.nombre = ?");
            params.add(rolFiltro);
        }
        if (activo != null) {
            sql.append(" AND u.activo = ?");
            params.add(activo);
        }
        if (StringUtils.hasText(q)) {
            String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
            sql.append(" AND (lower(u.username) LIKE ? OR lower(u.email) LIKE ?"
                    + " OR lower(u.nombre) LIKE ? OR lower(u.apellido) LIKE ?)");
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }
        sql.append(" ORDER BY u.username NULLS LAST, u.id_usuario");

        return jdbcTemplate.query(sql.toString(), USUARIO_MAPPER, params.toArray())
                .stream()
                .map(this::toResumen)
                .toList();
    }

    public UsuarioDetalleResponse crear(CrearUsuarioRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("El cuerpo de la solicitud es obligatorio");
        }
        String username = requiredField(request.username(), "El usuario es obligatorio", 60);
        String email = requiredField(request.email(), "El email es obligatorio", 150);
        validateEmail(email);
        String nombre = requiredField(request.nombre(), "El nombre es obligatorio", 100);
        String apellido = requiredField(request.apellido(), "El apellido es obligatorio", 100);
        String telefono = optionalField(request.telefono(), "El telefono no puede superar los 30 caracteres", 30);
        String dni = optionalField(request.dni(), "El DNI no puede superar los 15 caracteres", 15);
        String password = validatePassword(request.passwordInicial());
        String rol = normalizeRol(request.rol());

        TenantContext context = TenantContextHolder.require();
        Integer idLiga = request.idLiga();
        Integer idClub = request.idClub();

        if (!context.isSuperAdmin()) {
            if (!context.hasClubScope()) {
                throw new AccessDeniedException("El usuario autenticado no posee alcance de club");
            }
            if (idLiga != null) {
                throw new AccessDeniedException("Un administrador de club no puede crear usuarios de liga");
            }
            if (idClub != null && !Objects.equals(idClub, context.idClub())) {
                throw new AccessDeniedException("Acceso denegado a usuarios de otro club");
            }
            if ("SUPERADMIN".equals(rol)) {
                throw new AccessDeniedException("Un administrador de club no puede asignar el rol SUPERADMIN");
            }
            idLiga = null;
            idClub = context.idClub();
        } else if ((idLiga == null) == (idClub == null)) {
            throw new BusinessRuleException("Debe indicar exactamente un alcance: idLiga o idClub");
        }

        if ("SUPERADMIN".equals(rol)) {
            if (idLiga == null) {
                throw new BusinessRuleException("El rol SUPERADMIN requiere alcance de liga");
            }
            if (!exists("SELECT count(*) FROM liga WHERE id_liga = ?", idLiga)) {
                throw new ResourceNotFoundException("Liga no encontrada");
            }
        } else {
            if (idClub == null) {
                throw new BusinessRuleException("El rol " + rol + " requiere alcance de club");
            }
            if (!exists("SELECT count(*) FROM club WHERE id_club = ?", idClub)) {
                throw new ResourceNotFoundException("Club no encontrado");
            }
        }

        if (exists("SELECT count(*) FROM usuario WHERE lower(username) = lower(?)", username)) {
            throw new ConflictException("El nombre de usuario ya existe");
        }
        if (exists("SELECT count(*) FROM usuario WHERE lower(email) = lower(?)", email)) {
            throw new ConflictException("El email ya existe");
        }

        Integer finalIdLiga = idLiga;
        Integer finalIdClub = idClub;
        String sub = keycloakAdminService.createUser(new KeycloakCreateUserCommand(
                username, email, nombre, apellido, password, finalIdLiga, finalIdClub));

        Integer idUsuario;
        try {
            keycloakAdminService.assignRealmRole(sub, rol);
            idUsuario = transactionTemplate.execute(status -> {
                Integer id = jdbcTemplate.queryForObject("""
                        INSERT INTO usuario (id_liga, id_club, keycloak_sub, username, email,
                                             nombre, apellido, telefono, dni, activo)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, true)
                        RETURNING id_usuario
                        """, Integer.class, finalIdLiga, finalIdClub, sub, username, email,
                        nombre, apellido, telefono, dni);
                Integer idRol = findRolId(rol);
                jdbcTemplate.update("""
                        INSERT INTO usuario_rol (id_usuario, id_rol, fecha_inicio)
                        VALUES (?, ?, ?)
                        """, id, idRol, LocalDate.now());
                return id;
            });
        } catch (RuntimeException ex) {
            deleteKeycloakUserSafely(sub);
            throw ex;
        }
        if (idUsuario == null) {
            deleteKeycloakUserSafely(sub);
            throw new IllegalStateException("No se pudo obtener el identificador del usuario creado");
        }
        return obtenerDetalle(idUsuario);
    }

    public UsuarioDetalleResponse obtenerDetalle(Integer idUsuario) {
        TenantContext context = TenantContextHolder.require();
        UsuarioRow usuario = findUsuario(idUsuario);
        assertCanManage(context, usuario);
        return toDetalle(usuario, findHistorialRoles(idUsuario), findCategoriasAsignadas(idUsuario));
    }

    public UsuarioDetalleResponse actualizar(Integer idUsuario, ActualizarUsuarioRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("El cuerpo de la solicitud es obligatorio");
        }
        TenantContext context = TenantContextHolder.require();
        UsuarioRow actual = findUsuario(idUsuario);
        assertCanManage(context, actual);

        String username = request.username() != null
                ? requiredField(request.username(), "El usuario es obligatorio", 60)
                : actual.username();
        String email = request.email() != null
                ? requiredField(request.email(), "El email es obligatorio", 150)
                : actual.email();
        if (request.email() != null) {
            validateEmail(email);
        }
        String nombre = request.nombre() != null
                ? requiredField(request.nombre(), "El nombre es obligatorio", 100)
                : actual.nombre();
        String apellido = request.apellido() != null
                ? requiredField(request.apellido(), "El apellido es obligatorio", 100)
                : actual.apellido();
        String telefono = request.telefono() != null
                ? optionalField(request.telefono(), "El telefono no puede superar los 30 caracteres", 30)
                : actual.telefono();
        String dni = request.dni() != null
                ? optionalField(request.dni(), "El DNI no puede superar los 15 caracteres", 15)
                : actual.dni();
        boolean activo = request.activo() != null ? request.activo() : actual.activo();

        if (!activo && context.keycloakSub().equals(actual.keycloakSub())) {
            throw new BusinessRuleException("No puede desactivar su propio usuario");
        }
        if (!Objects.equals(username, actual.username())
                && exists("SELECT count(*) FROM usuario WHERE id_usuario <> ? AND lower(username) = lower(?)",
                idUsuario, username)) {
            throw new ConflictException("El nombre de usuario ya existe");
        }
        if (!Objects.equals(email, actual.email())
                && exists("SELECT count(*) FROM usuario WHERE id_usuario <> ? AND lower(email) = lower(?)",
                idUsuario, email)) {
            throw new ConflictException("El email ya existe");
        }

        boolean profileChanged = !Objects.equals(username, actual.username())
                || !Objects.equals(email, actual.email())
                || !Objects.equals(nombre, actual.nombre())
                || !Objects.equals(apellido, actual.apellido());
        boolean activeChanged = activo != actual.activo();

        try {
            if (profileChanged) {
                keycloakAdminService.updateUserProfile(actual.keycloakSub(), username, email, nombre, apellido);
            }
            if (activeChanged) {
                keycloakAdminService.setUserEnabled(actual.keycloakSub(), activo);
            }
            transactionTemplate.execute(status -> {
                jdbcTemplate.update("""
                        UPDATE usuario
                        SET username = ?, email = ?, nombre = ?, apellido = ?, telefono = ?, dni = ?, activo = ?
                        WHERE id_usuario = ?
                        """, username, email, nombre, apellido, telefono, dni, activo, idUsuario);
                return null;
            });
        } catch (RuntimeException ex) {
            if (profileChanged) {
                restoreProfileSafely(actual);
            }
            if (activeChanged) {
                setEnabledSafely(actual.keycloakSub(), actual.activo());
            }
            throw ex;
        }
        return obtenerDetalle(idUsuario);
    }

    public UsuarioDetalleResponse cambiarRol(Integer idUsuario, CambiarRolRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("El cuerpo de la solicitud es obligatorio");
        }
        String rolNuevo = normalizeRol(request.rol());
        TenantContext context = TenantContextHolder.require();
        UsuarioRow actual = findUsuario(idUsuario);
        assertCanManage(context, actual);

        if (rolNuevo.equals(actual.rolVigente())) {
            throw new BusinessRuleException("El usuario ya tiene el rol " + rolNuevo);
        }
        if ("SUPERADMIN".equals(rolNuevo)) {
            if (!context.isSuperAdmin()) {
                throw new AccessDeniedException("Un administrador de club no puede asignar el rol SUPERADMIN");
            }
            if (actual.idLiga() == null) {
                throw new BusinessRuleException("El rol SUPERADMIN requiere alcance de liga");
            }
        } else if (actual.idClub() == null) {
            throw new BusinessRuleException("El rol " + rolNuevo + " requiere alcance de club");
        }
        if (context.keycloakSub().equals(actual.keycloakSub())
                && !ADMIN_ROLES.contains(rolNuevo)
                && !existsOtroAdministradorActivo(actual)) {
            throw new BusinessRuleException(
                    "No puede cambiar su propio rol: la institucion quedaria sin administrador activo");
        }

        String rolAnterior = actual.rolVigente();
        boolean removedOld = false;
        boolean assignedNew = false;
        try {
            if (rolAnterior != null) {
                keycloakAdminService.removeRealmRole(actual.keycloakSub(), rolAnterior);
                removedOld = true;
            }
            keycloakAdminService.assignRealmRole(actual.keycloakSub(), rolNuevo);
            assignedNew = true;
            transactionTemplate.execute(status -> {
                LocalDate hoy = LocalDate.now();
                if (rolAnterior != null) {
                    jdbcTemplate.update("""
                            UPDATE usuario_rol
                            SET fecha_fin = ?
                            WHERE id_usuario = ? AND fecha_fin IS NULL
                            """, hoy, idUsuario);
                }
                Integer idRol = findRolId(rolNuevo);
                jdbcTemplate.update("""
                        INSERT INTO usuario_rol (id_usuario, id_rol, fecha_inicio)
                        VALUES (?, ?, ?)
                        """, idUsuario, idRol, hoy);
                if (CATEGORY_ROLES.contains(rolNuevo)) {
                    jdbcTemplate.update("""
                            UPDATE usuario_categoria
                            SET rol_en_categoria = ?
                            WHERE id_usuario = ?
                            """, rolNuevo, idUsuario);
                } else {
                    jdbcTemplate.update("DELETE FROM usuario_categoria WHERE id_usuario = ?", idUsuario);
                }
                return null;
            });
        } catch (RuntimeException ex) {
            if (assignedNew) {
                removeRealmRoleSafely(actual.keycloakSub(), rolNuevo);
            }
            if (removedOld && rolAnterior != null) {
                assignRealmRoleSafely(actual.keycloakSub(), rolAnterior);
            }
            throw ex;
        }
        return obtenerDetalle(idUsuario);
    }

    public CategoriasUsuarioResponse obtenerCategorias(Integer idUsuario) {
        TenantContext context = TenantContextHolder.require();
        UsuarioRow usuario = findUsuario(idUsuario);
        assertCanManage(context, usuario);
        return toCategoriasResponse(usuario);
    }

    public CategoriasUsuarioResponse asignarCategorias(Integer idUsuario, AsignarCategoriasRequest request) {
        TenantContext context = TenantContextHolder.require();
        UsuarioRow usuario = findUsuario(idUsuario);
        assertCanManage(context, usuario);

        String rol = usuario.rolVigente();
        if (rol == null || !CATEGORY_ROLES.contains(rol)) {
            throw new BusinessRuleException(
                    "El rol " + (rol != null ? rol : "sin rol vigente") + " no admite asignacion de categorias");
        }
        if (usuario.idClub() == null) {
            throw new BusinessRuleException("El usuario no tiene alcance de club para asignar categorias");
        }

        List<CategoriaAsignacionRequest> solicitadas = request != null && request.categorias() != null
                ? request.categorias()
                : List.of();
        Set<Integer> ids = new HashSet<>();
        List<CategoriaAsignacionRequest> normalizadas = new ArrayList<>();
        for (CategoriaAsignacionRequest item : solicitadas) {
            if (item == null || item.idClubTemporadaCategoria() == null) {
                throw new IllegalArgumentException("Cada categoria debe indicar idClubTemporadaCategoria");
            }
            Integer idCcc = item.idClubTemporadaCategoria();
            if (!ids.add(idCcc)) {
                throw new BusinessRuleException("Categoria duplicada en la solicitud: " + idCcc);
            }
            String rolEnCategoria = rol;
            if (StringUtils.hasText(item.rolEnCategoria())) {
                String indicado = item.rolEnCategoria().trim().toUpperCase(Locale.ROOT);
                if (!rol.equals(indicado)) {
                    throw new BusinessRuleException(
                            "rolEnCategoria " + indicado + " no coincide con el rol vigente " + rol);
                }
                rolEnCategoria = indicado;
            }
            CccRow ccc = findCcc(idCcc);
            if (!Objects.equals(usuario.idClub(), ccc.idClub())) {
                throw new BusinessRuleException("La categoria no pertenece al club del usuario");
            }
            if (!ccc.activa()) {
                throw new BusinessRuleException("La categoria no esta activa para el club");
            }
            normalizadas.add(new CategoriaAsignacionRequest(idCcc, rolEnCategoria));
        }

        transactionTemplate.execute(status -> {
            jdbcTemplate.update("DELETE FROM usuario_categoria WHERE id_usuario = ?", idUsuario);
            for (CategoriaAsignacionRequest item : normalizadas) {
                jdbcTemplate.update("""
                        INSERT INTO usuario_categoria (id_usuario, id_club_temporada_categoria, rol_en_categoria)
                        VALUES (?, ?, ?)
                        """, idUsuario, item.idClubTemporadaCategoria(), item.rolEnCategoria());
            }
            return null;
        });
        return toCategoriasResponse(findUsuario(idUsuario));
    }

    private CategoriasUsuarioResponse toCategoriasResponse(UsuarioRow usuario) {
        return new CategoriasUsuarioResponse(
                usuario.idUsuario(),
                usuario.rolVigente(),
                findCategoriasAsignadas(usuario.idUsuario()),
                findCategoriasDisponibles(usuario.idClub())
        );
    }

    private UsuarioRow findUsuario(Integer idUsuario) {
        List<UsuarioRow> rows = jdbcTemplate.query(
                SELECT_USUARIO + " WHERE u.id_usuario = ?", USUARIO_MAPPER, idUsuario);
        if (rows.isEmpty()) {
            throw new ResourceNotFoundException("Usuario no encontrado");
        }
        return rows.getFirst();
    }

    private void assertCanManage(TenantContext context, UsuarioRow usuario) {
        if (context.isSuperAdmin()) {
            return;
        }
        if (!context.hasClubScope() || usuario.idClub() == null
                || !Objects.equals(context.idClub(), usuario.idClub())) {
            throw new AccessDeniedException("No tiene permisos para administrar usuarios de otro club");
        }
        if ("SUPERADMIN".equals(usuario.rolVigente())) {
            throw new AccessDeniedException("Un administrador de club no puede gestionar usuarios SUPERADMIN");
        }
    }

    private boolean existsOtroAdministradorActivo(UsuarioRow actual) {
        if (actual.idClub() != null) {
            return exists("""
                    SELECT count(*)
                    FROM usuario u
                    JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario AND ur.fecha_fin IS NULL
                    JOIN rol r ON r.id_rol = ur.id_rol
                    WHERE u.id_usuario <> ?
                      AND u.activo = true
                      AND u.id_club = ?
                      AND r.nombre IN ('SUPERADMIN', 'ADMIN_CLUB')
                    """, actual.idUsuario(), actual.idClub());
        }
        if (actual.idLiga() != null) {
            return exists("""
                    SELECT count(*)
                    FROM usuario u
                    JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario AND ur.fecha_fin IS NULL
                    JOIN rol r ON r.id_rol = ur.id_rol
                    WHERE u.id_usuario <> ?
                      AND u.activo = true
                      AND u.id_liga = ?
                      AND r.nombre IN ('SUPERADMIN', 'ADMIN_CLUB')
                    """, actual.idUsuario(), actual.idLiga());
        }
        return false;
    }

    private List<RolHistorialResponse> findHistorialRoles(Integer idUsuario) {
        return jdbcTemplate.query("""
                SELECT r.nombre AS rol, ur.fecha_inicio, ur.fecha_fin
                FROM usuario_rol ur
                JOIN rol r ON r.id_rol = ur.id_rol
                WHERE ur.id_usuario = ?
                ORDER BY ur.fecha_inicio DESC, r.nombre
                """, (rs, rowNum) -> new RolHistorialResponse(
                rs.getString("rol"),
                rs.getObject("fecha_inicio", LocalDate.class),
                rs.getObject("fecha_fin", LocalDate.class)
        ), idUsuario);
    }

    private List<CategoriaAsignadaResponse> findCategoriasAsignadas(Integer idUsuario) {
        return jdbcTemplate.query("""
                SELECT ctc.id_club_temporada_categoria,
                       ctc.id_temporada,
                       t.anio AS anio_temporada,
                       t.activa AS temporada_activa,
                       ctc.id_categoria,
                       c.nombre AS categoria,
                       ctc.activa,
                       uc.rol_en_categoria
                FROM usuario_categoria uc
                JOIN club_temporada_categoria ctc
                  ON ctc.id_club_temporada_categoria = uc.id_club_temporada_categoria
                JOIN temporada t ON t.id_temporada = ctc.id_temporada
                JOIN categoria c ON c.id_categoria = ctc.id_categoria
                WHERE uc.id_usuario = ?
                ORDER BY t.anio DESC, c.nombre
                """, CATEGORIA_ASIGNADA_MAPPER, idUsuario);
    }

    private List<CategoriaDisponibleResponse> findCategoriasDisponibles(Integer idClub) {
        if (idClub == null) {
            return List.of();
        }
        return jdbcTemplate.query("""
                SELECT ctc.id_club_temporada_categoria,
                       ctc.id_temporada,
                       t.anio AS anio_temporada,
                       t.activa AS temporada_activa,
                       ctc.id_categoria,
                       c.nombre AS categoria,
                       ctc.activa
                FROM club_temporada_categoria ctc
                JOIN temporada t ON t.id_temporada = ctc.id_temporada
                JOIN categoria c ON c.id_categoria = ctc.id_categoria
                WHERE ctc.id_club = ? AND ctc.activa = true
                ORDER BY (t.fecha_cierre IS NULL) DESC, t.activa DESC, t.anio DESC, c.nombre
                """, CATEGORIA_DISPONIBLE_MAPPER, idClub);
    }

    private CccRow findCcc(Integer idCcc) {
        List<CccRow> rows = jdbcTemplate.query("""
                SELECT id_club, activa
                FROM club_temporada_categoria
                WHERE id_club_temporada_categoria = ?
                """, (rs, rowNum) -> new CccRow(
                (Integer) rs.getObject("id_club"),
                rs.getBoolean("activa")
        ), idCcc);
        if (rows.isEmpty()) {
            throw new ResourceNotFoundException("Categoria de club no encontrada: " + idCcc);
        }
        return rows.getFirst();
    }

    private Integer findRolId(String rol) {
        List<Integer> ids = jdbcTemplate.queryForList(
                "SELECT id_rol FROM rol WHERE nombre = ?", Integer.class, rol);
        if (ids.isEmpty()) {
            throw new ResourceNotFoundException("Rol no encontrado en el catalogo: " + rol);
        }
        return ids.getFirst();
    }

    private UsuarioResumenResponse toResumen(UsuarioRow row) {
        return new UsuarioResumenResponse(
                row.idUsuario(), row.username(), row.email(), row.nombre(), row.apellido(),
                row.telefono(), row.dni(), row.activo(), row.rolVigente(), row.idLiga(), row.idClub(),
                row.nombreLiga(), row.nombreClub());
    }

    private UsuarioDetalleResponse toDetalle(
            UsuarioRow row,
            List<RolHistorialResponse> historial,
            List<CategoriaAsignadaResponse> categorias
    ) {
        return new UsuarioDetalleResponse(
                row.idUsuario(), row.username(), row.email(), row.nombre(), row.apellido(),
                row.telefono(), row.dni(), row.activo(), row.rolVigente(), row.idLiga(), row.idClub(),
                row.nombreLiga(), row.nombreClub(), historial, categorias);
    }

    private void deleteKeycloakUserSafely(String keycloakSub) {
        try {
            keycloakAdminService.deleteUser(keycloakSub);
        } catch (RuntimeException ex) {
            log.warn("No se pudo compensar la creacion del usuario en Keycloak {}: {}", keycloakSub, ex.getMessage());
        }
    }

    private void restoreProfileSafely(UsuarioRow actual) {
        try {
            keycloakAdminService.updateUserProfile(
                    actual.keycloakSub(), actual.username(), actual.email(), actual.nombre(), actual.apellido());
        } catch (RuntimeException ex) {
            log.warn("No se pudo compensar el perfil en Keycloak {}: {}", actual.keycloakSub(), ex.getMessage());
        }
    }

    private void setEnabledSafely(String keycloakSub, boolean enabled) {
        try {
            keycloakAdminService.setUserEnabled(keycloakSub, enabled);
        } catch (RuntimeException ex) {
            log.warn("No se pudo compensar el estado en Keycloak {}: {}", keycloakSub, ex.getMessage());
        }
    }

    private void removeRealmRoleSafely(String keycloakSub, String rol) {
        try {
            keycloakAdminService.removeRealmRole(keycloakSub, rol);
        } catch (RuntimeException ex) {
            log.warn("No se pudo compensar el rol {} en Keycloak {}: {}", rol, keycloakSub, ex.getMessage());
        }
    }

    private void assignRealmRoleSafely(String keycloakSub, String rol) {
        try {
            keycloakAdminService.assignRealmRole(keycloakSub, rol);
        } catch (RuntimeException ex) {
            log.warn("No se pudo restaurar el rol {} en Keycloak {}: {}", rol, keycloakSub, ex.getMessage());
        }
    }

    private boolean exists(String sql, Object... args) {
        Long count = jdbcTemplate.queryForObject(sql, Long.class, args);
        return count != null && count > 0;
    }

    private static String normalizeRol(String raw) {
        if (!StringUtils.hasText(raw)) {
            throw new IllegalArgumentException("El rol es obligatorio");
        }
        String rol = raw.trim().toUpperCase(Locale.ROOT);
        if (!ROLES.contains(rol)) {
            throw new IllegalArgumentException("Rol invalido: " + raw);
        }
        return rol;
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

    private static String validatePassword(String password) {
        if (!StringUtils.hasText(password) || password.length() < 8) {
            throw new IllegalArgumentException("La contrasena inicial debe tener al menos 8 caracteres");
        }
        return password;
    }

    private record UsuarioRow(
            Integer idUsuario,
            Integer idLiga,
            Integer idClub,
            String keycloakSub,
            String username,
            String email,
            String nombre,
            String apellido,
            String telefono,
            String dni,
            boolean activo,
            String rolVigente,
            String nombreLiga,
            String nombreClub
    ) {
    }

    private record CccRow(Integer idClub, boolean activa) {
    }
}
