package com.clubes.backend.seeding;

import com.clubes.backend.keycloak.KeycloakAdminService;
import com.clubes.backend.keycloak.KeycloakUserProfile;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Semilla de desarrollo: deja el sistema usable sin cargar datos a mano.
 *
 * <p>Es idempotente por diseno: cada entidad se busca por su clave natural antes de insertarse,
 * y el cargo vigente de cada usuario se crea una sola vez. Correrla dos veces no duplica filas.
 *
 * <p>Los usuarios de Keycloak ya existen en el realm {@code clubes}; para cada uno se resuelve su
 * representacion completa por username y se proyectan en PostgreSQL {@code username}, {@code email},
 * {@code nombre} y {@code apellido} usando {@code keycloak_sub} como vinculo. Si el registro local ya
 * existe, solo se actualizan esos campos de identidad: {@code telefono}, {@code dni}, alcance,
 * {@code activo} e historial de roles se conservan.</p>
 */
@Service
public class DevSeedService {

    private static final Logger log = LoggerFactory.getLogger(DevSeedService.class);

    private static final String LIGA_NOMBRE = "Liga de Desarrollo";
    private static final String LIGA_PROVINCIA = "Entre Rios";
    private static final String CLUB_CUIT = "30-00000000-1";
    private static final String CLUB_NOMBRE = "Club Agrario Rocamora";
    private static final int TEMPORADA_ANIO = 2026;
    private static final List<String> CATEGORIAS = List.of("2010", "2011");
    private static final String CATEGORIA_PRINCIPAL = "2010";

    private static final List<SeedUser> USUARIOS = List.of(
            new SeedUser("admin", "SUPERADMIN", true),
            new SeedUser("admin-club", "ADMIN_CLUB", false),
            new SeedUser("tesorero", "TESORERO", false),
            new SeedUser("delegado", "DELEGADO", false),
            new SeedUser("entrenador", "ENTRENADOR", false));

    private final JdbcTemplate jdbcTemplate;
    private final KeycloakAdminService keycloakAdminService;

    public DevSeedService(JdbcTemplate jdbcTemplate, KeycloakAdminService keycloakAdminService) {
        this.jdbcTemplate = jdbcTemplate;
        this.keycloakAdminService = keycloakAdminService;
    }

    @Transactional
    public Map<String, Integer> execute() {
        long idLiga = ensureLiga();
        long idClub = ensureClub(idLiga);
        long idTemporada = ensureTemporada(idLiga);
        Map<String, Long> categorias = ensureCategorias(idLiga);
        ensureClubTemporadaCategoria(idClub, idTemporada, categorias.get(CATEGORIA_PRINCIPAL));

        LocalDate inicioCargo = findTemporadaInicio(idTemporada);
        for (SeedUser usuario : USUARIOS) {
            KeycloakUserProfile perfilKeycloak = keycloakAdminService.findUserByUsername(usuario.username())
                    .orElseThrow(() -> new IllegalStateException(
                            "El usuario '" + usuario.username() + "' no existe en Keycloak: "
                                    + "importá el realm 'clubes' antes de correr la semilla"));
            long idUsuario = ensureUsuario(perfilKeycloak, usuario, idLiga, idClub);
            ensureUsuarioRol(idUsuario, usuario.rol(), inicioCargo);
        }

        Map<String, Integer> filas = resumen();
        log.info("Semilla de desarrollo completada: {}", filas);
        return filas;
    }

    private long ensureLiga() {
        Long existente = findLong("select id_liga from liga where nombre = ?", LIGA_NOMBRE);
        if (existente != null) {
            return existente;
        }
        return insertar("""
                insert into liga (nombre, provincia, activa)
                values (?, ?, true)
                returning id_liga
                """, LIGA_NOMBRE, LIGA_PROVINCIA);
    }

    private long ensureClub(long idLiga) {
        Long existente = findLong("select id_club from club where cuit = ?", CLUB_CUIT);
        if (existente != null) {
            return existente;
        }
        return insertar("""
                insert into club (id_liga, nombre, cuit, domicilio, activo)
                values (?, ?, ?, ?, true)
                returning id_club
                """, idLiga, CLUB_NOMBRE, CLUB_CUIT, "Rocamora, Entre Rios");
    }

    private long ensureTemporada(long idLiga) {
        Long existente = findLong(
                "select id_temporada from temporada where id_liga = ? and anio = ?", idLiga, TEMPORADA_ANIO);
        if (existente != null) {
            return existente;
        }
        return insertar("""
                insert into temporada (id_liga, anio, fecha_inicio, fecha_fin, activa)
                values (?, ?, ?, ?, true)
                returning id_temporada
                """, idLiga, TEMPORADA_ANIO,
                LocalDate.of(TEMPORADA_ANIO, 1, 1),
                LocalDate.of(TEMPORADA_ANIO, 12, 31));
    }

    private Map<String, Long> ensureCategorias(long idLiga) {
        Map<String, Long> resultado = new LinkedHashMap<>();
        for (String nombre : CATEGORIAS) {
            int anio = Integer.parseInt(nombre);
            Long existente = findLong(
                    "select id_categoria from categoria where id_liga = ? and nombre = ?", idLiga, nombre);
            if (existente == null) {
                existente = insertar("""
                        insert into categoria (id_liga, anio_desde, anio_hasta, nombre)
                        values (?, ?, ?, ?)
                        returning id_categoria
                        """, idLiga, anio, anio, nombre);
            }
            resultado.put(nombre, existente);
        }
        return resultado;
    }

    private void ensureClubTemporadaCategoria(long idClub, long idTemporada, long idCategoria) {
        Long existente = findLong("""
                select id_club_temporada_categoria
                from club_temporada_categoria
                where id_club = ? and id_temporada = ? and id_categoria = ?
                """, idClub, idTemporada, idCategoria);
        if (existente != null) {
            return;
        }
        insertar("""
                insert into club_temporada_categoria (id_club, id_temporada, id_categoria, activa)
                values (?, ?, ?, true)
                returning id_club_temporada_categoria
                """, idClub, idTemporada, idCategoria);
    }

    private long ensureUsuario(KeycloakUserProfile perfilKeycloak, SeedUser usuario, long idLiga, long idClub) {
        String keycloakSub = perfilKeycloak.id();
        Long existente = findLong("select id_usuario from usuario where keycloak_sub = ?", keycloakSub);
        if (existente != null) {
            // Solo se refresca la proyeccion de identidad; el resto es dato de negocio local.
            jdbcTemplate.update("""
                    update usuario
                    set username = ?, email = ?, nombre = ?, apellido = ?
                    where id_usuario = ?
                    """, perfilKeycloak.username(), perfilKeycloak.email(),
                    perfilKeycloak.firstName(), perfilKeycloak.lastName(), existente);
            return existente;
        }
        List<String> conflictos = new java.util.ArrayList<>();
        if (perfilKeycloak.username() != null && findLong(
                "select id_usuario from usuario where keycloak_sub <> ? and lower(username) = lower(?)",
                keycloakSub, perfilKeycloak.username()) != null) {
            conflictos.add("username '" + perfilKeycloak.username() + "'");
        }
        if (perfilKeycloak.email() != null && findLong(
                "select id_usuario from usuario where keycloak_sub <> ? and lower(email) = lower(?)",
                keycloakSub, perfilKeycloak.email()) != null) {
            conflictos.add("email '" + perfilKeycloak.email() + "'");
        }
        if (!conflictos.isEmpty()) {
            throw new IllegalStateException(
                    "El usuario '" + perfilKeycloak.username() + "' no puede proyectarse: ya existe localmente "
                            + "una fila con otro keycloak_sub que coincide por "
                            + String.join(" y ", conflictos)
                            + ". La proyeccion local esta desincronizada con Keycloak y requiere reconciliacion; "
                            + "no se insertaron ni modificaron filas.");
        }
        Long liga = usuario.scopeLiga() ? idLiga : null;
        Long club = usuario.scopeLiga() ? null : idClub;
        return insertar("""
                insert into usuario (id_liga, id_club, keycloak_sub, username, email, nombre, apellido, activo)
                values (?, ?, ?, ?, ?, ?, ?, true)
                returning id_usuario
                """, liga, club, keycloakSub, perfilKeycloak.username(), perfilKeycloak.email(),
                perfilKeycloak.firstName(), perfilKeycloak.lastName());
    }

    private void ensureUsuarioRol(long idUsuario, String rol, LocalDate fechaInicio) {
        Long idRol = findLong("select id_rol from rol where nombre = ?", rol);
        if (idRol == null) {
            throw new IllegalStateException(
                    "Falta el rol '" + rol + "' en la tabla rol: aplicá las migraciones (V3) antes de la semilla");
        }
        Long vigente = findLong(
                "select id_rol from usuario_rol where id_usuario = ? and fecha_fin is null", idUsuario);
        if (vigente != null) {
            return;
        }
        jdbcTemplate.update("""
                insert into usuario_rol (id_usuario, id_rol, fecha_inicio)
                values (?, ?, ?)
                """, idUsuario, idRol, fechaInicio);
    }

    private LocalDate findTemporadaInicio(long idTemporada) {
        return jdbcTemplate.queryForObject(
                "select fecha_inicio from temporada where id_temporada = ?", LocalDate.class, idTemporada);
    }

    private Map<String, Integer> resumen() {
        Map<String, Integer> filas = new LinkedHashMap<>();
        for (String tabla : List.of(
                "liga", "club", "temporada", "categoria", "club_temporada_categoria", "usuario", "usuario_rol")) {
            Integer cantidad = jdbcTemplate.queryForObject("select count(*) from " + tabla, Integer.class);
            filas.put(tabla, cantidad == null ? 0 : cantidad);
        }
        return filas;
    }

    private Long findLong(String sql, Object... args) {
        List<Long> ids = jdbcTemplate.queryForList(sql, Long.class, args);
        return ids.isEmpty() ? null : ids.get(0);
    }

    private long insertar(String sql, Object... args) {
        Long id = jdbcTemplate.queryForObject(sql, Long.class, args);
        if (id == null) {
            throw new IllegalStateException("La insercion no devolvio un id");
        }
        return id;
    }

    private record SeedUser(String username, String rol, boolean scopeLiga) {
    }
}
