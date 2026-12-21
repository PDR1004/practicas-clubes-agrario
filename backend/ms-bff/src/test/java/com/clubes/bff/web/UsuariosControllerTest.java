package com.clubes.bff.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clubes.bff.client.BackendClient;
import com.clubes.bff.error.GlobalExceptionHandler;
import com.clubes.bff.security.KeycloakRealmRoleConverter;
import com.clubes.bff.security.SecurityConfig;
import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WebMvcTest(controllers = UsuariosController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
class UsuariosControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private BackendClient backendClient;

    private static RequestPostProcessor token(String... roles) {
        return jwt().jwt(j -> j
                        .subject("sub-test")
                        .claim("realm_access", Map.of("roles", List.of(roles))))
                .authorities(new KeycloakRealmRoleConverter());
    }

    private static FeignException feignHttpError(int status, String body) {
        FeignException ex = mock(FeignException.class);
        when(ex.status()).thenReturn(status);
        when(ex.contentUTF8()).thenReturn(body);
        return ex;
    }

    private static FeignException feignConnectionError() {
        Request req = Request.create(
                Request.HttpMethod.GET,
                "http://ms-backend:9003/backend/usuarios/7",
                Collections.emptyMap(),
                null,
                StandardCharsets.UTF_8,
                new RequestTemplate()
        );
        return new FeignException.ServiceUnavailable("Upstream down", req, null, Collections.emptyMap());
    }

    private static CategoriaAsignadaResponse categoriaAsignada() {
        return new CategoriaAsignadaResponse(10, 2, 2026, true, 5, "Sub 14", true, "DELEGADO");
    }

    private static UsuarioResumenResponse resumen() {
        return new UsuarioResumenResponse(
                7, "juan.delegado", "juan@clubes.local", "Juan", "Perez",
                "+5491123456789", "30111222", true, "DELEGADO", null, 1,
                null, "Club Agrario Rocamora");
    }

    private static UsuarioResumenResponse resumenLiga() {
        return new UsuarioResumenResponse(
                8, "admin", "superadmin@clubes.local", "Super", "Admin",
                null, null, true, "SUPERADMIN", 1, null,
                "Liga de Desarrollo", null);
    }

    private static UsuarioDetalleResponse detalle(String rolVigente) {
        return new UsuarioDetalleResponse(
                7, "juan.delegado", "juan@clubes.local", "Juan", "Perez",
                "+5491123456789", "30111222", true, rolVigente, null, 1,
                null, "Club Agrario Rocamora",
                List.of(
                        new RolHistorialResponse(rolVigente, LocalDate.of(2026, 1, 1), null),
                        new RolHistorialResponse("TESORERO", LocalDate.of(2025, 1, 1), LocalDate.of(2025, 12, 31))
                ),
                List.of(categoriaAsignada())
        );
    }

    private static CategoriasUsuarioResponse categorias() {
        return new CategoriasUsuarioResponse(
                7, "DELEGADO",
                List.of(categoriaAsignada()),
                List.of(new CategoriaDisponibleResponse(11, 2, 2026, true, 6, "Sub 16", true))
        );
    }

    @Test
    void listarDelegaConFiltrosYSerializaElListado() throws Exception {
        given(backendClient.listarUsuarios("DELEGADO", true, "juan")).willReturn(List.of(resumen()));

        mockMvc.perform(get("/usuarios")
                        .param("rol", "DELEGADO")
                        .param("activo", "true")
                        .param("q", "juan")
                        .with(token("ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].idUsuario").value(7))
                .andExpect(jsonPath("$[0].username").value("juan.delegado"))
                .andExpect(jsonPath("$[0].email").value("juan@clubes.local"))
                .andExpect(jsonPath("$[0].nombre").value("Juan"))
                .andExpect(jsonPath("$[0].apellido").value("Perez"))
                .andExpect(jsonPath("$[0].telefono").value("+5491123456789"))
                .andExpect(jsonPath("$[0].dni").value("30111222"))
                .andExpect(jsonPath("$[0].activo").value(true))
                .andExpect(jsonPath("$[0].rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$[0].idLiga").isEmpty())
                .andExpect(jsonPath("$[0].idClub").value(1))
                .andExpect(jsonPath("$[0].nombreLiga").isEmpty())
                .andExpect(jsonPath("$[0].nombreClub").value("Club Agrario Rocamora"));

        verify(backendClient).listarUsuarios(eq("DELEGADO"), eq(true), eq("juan"));
    }

    @Test
    void listarSerializaNombreDeLigaCuandoElAlcanceEsLiga() throws Exception {
        given(backendClient.listarUsuarios(null, null, null)).willReturn(List.of(resumenLiga()));

        mockMvc.perform(get("/usuarios").with(token("SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value("admin"))
                .andExpect(jsonPath("$[0].idLiga").value(1))
                .andExpect(jsonPath("$[0].idClub").isEmpty())
                .andExpect(jsonPath("$[0].nombreLiga").value("Liga de Desarrollo"))
                .andExpect(jsonPath("$[0].nombreClub").isEmpty());
    }

    @Test
    void listarSinFiltrosDelegaConParametrosNulos() throws Exception {
        given(backendClient.listarUsuarios(null, null, null)).willReturn(List.of());

        mockMvc.perform(get("/usuarios").with(token("SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        verify(backendClient).listarUsuarios(null, null, null);
    }

    @Test
    void crearDelegaElBodyYDevuelve201ConLocationYDetalle() throws Exception {
        UsuarioDetalleResponse creado = detalle("DELEGADO");
        given(backendClient.crearUsuario(any())).willReturn(
                ResponseEntity.created(URI.create("/usuarios/7")).body(creado));
        String body = """
                {
                  "username": "juan.delegado",
                  "email": "juan@clubes.local",
                  "nombre": "Juan",
                  "apellido": "Perez",
                  "telefono": "+5491123456789",
                  "dni": "30111222",
                  "passwordInicial": "Secreta123",
                  "rol": "DELEGADO",
                  "idClub": 1,
                  "idLiga": null
                }
                """;

        mockMvc.perform(post("/usuarios")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body)
                        .with(token("ADMIN_CLUB")))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/usuarios/7"))
                .andExpect(jsonPath("$.idUsuario").value(7))
                .andExpect(jsonPath("$.username").value("juan.delegado"))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.historialRoles[0].rol").value("DELEGADO"))
                .andExpect(jsonPath("$.categorias[0].categoria").value("Sub 14"));

        ArgumentCaptor<CrearUsuarioRequest> captor = ArgumentCaptor.forClass(CrearUsuarioRequest.class);
        verify(backendClient).crearUsuario(captor.capture());
        assertThat(captor.getValue()).isEqualTo(new CrearUsuarioRequest(
                "juan.delegado", "juan@clubes.local", "Juan", "Perez",
                "+5491123456789", "30111222", "Secreta123", "DELEGADO", 1, null));
    }

    @Test
    void obtenerDelegaYSerializaElDetalleConHistorialYCategorias() throws Exception {
        given(backendClient.obtenerUsuario(7)).willReturn(detalle("DELEGADO"));

        mockMvc.perform(get("/usuarios/7").with(token("SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(7))
                .andExpect(jsonPath("$.username").value("juan.delegado"))
                .andExpect(jsonPath("$.email").value("juan@clubes.local"))
                .andExpect(jsonPath("$.nombre").value("Juan"))
                .andExpect(jsonPath("$.apellido").value("Perez"))
                .andExpect(jsonPath("$.telefono").value("+5491123456789"))
                .andExpect(jsonPath("$.dni").value("30111222"))
                .andExpect(jsonPath("$.activo").value(true))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.idLiga").isEmpty())
                .andExpect(jsonPath("$.idClub").value(1))
                .andExpect(jsonPath("$.nombreLiga").isEmpty())
                .andExpect(jsonPath("$.nombreClub").value("Club Agrario Rocamora"))
                .andExpect(jsonPath("$.historialRoles[0].rol").value("DELEGADO"))
                .andExpect(jsonPath("$.historialRoles[0].fechaInicio").value("2026-01-01"))
                .andExpect(jsonPath("$.historialRoles[0].fechaFin").isEmpty())
                .andExpect(jsonPath("$.historialRoles[1].rol").value("TESORERO"))
                .andExpect(jsonPath("$.historialRoles[1].fechaInicio").value("2025-01-01"))
                .andExpect(jsonPath("$.historialRoles[1].fechaFin").value("2025-12-31"))
                .andExpect(jsonPath("$.categorias[0].idClubTemporadaCategoria").value(10))
                .andExpect(jsonPath("$.categorias[0].idTemporada").value(2))
                .andExpect(jsonPath("$.categorias[0].anioTemporada").value(2026))
                .andExpect(jsonPath("$.categorias[0].temporadaActiva").value(true))
                .andExpect(jsonPath("$.categorias[0].idCategoria").value(5))
                .andExpect(jsonPath("$.categorias[0].categoria").value("Sub 14"))
                .andExpect(jsonPath("$.categorias[0].activa").value(true))
                .andExpect(jsonPath("$.categorias[0].rolEnCategoria").value("DELEGADO"));

        verify(backendClient).obtenerUsuario(7);
    }

    @Test
    void actualizarDelegaElBodyYSerializaElDetalleActualizado() throws Exception {
        given(backendClient.actualizarUsuario(eq(7), any())).willReturn(detalle("DELEGADO"));

        mockMvc.perform(patch("/usuarios/7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Juan Carlos\",\"telefono\":\"+5491100000000\",\"activo\":false}")
                        .with(token("ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(7))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"));

        ArgumentCaptor<ActualizarUsuarioRequest> captor = ArgumentCaptor.forClass(ActualizarUsuarioRequest.class);
        verify(backendClient).actualizarUsuario(eq(7), captor.capture());
        assertThat(captor.getValue()).isEqualTo(new ActualizarUsuarioRequest(
                null, null, "Juan Carlos", null, "+5491100000000", null, false));
    }

    @Test
    void cambiarRolDelegaElBodyYDevuelveElDetalleConNuevoRol() throws Exception {
        given(backendClient.cambiarRolUsuario(eq(7), any())).willReturn(detalle("ADMIN_CLUB"));

        mockMvc.perform(patch("/usuarios/7/rol")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":\"ADMIN_CLUB\"}")
                        .with(token("SUPERADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(7))
                .andExpect(jsonPath("$.rolVigente").value("ADMIN_CLUB"))
                .andExpect(jsonPath("$.historialRoles[0].rol").value("ADMIN_CLUB"));

        ArgumentCaptor<CambiarRolRequest> captor = ArgumentCaptor.forClass(CambiarRolRequest.class);
        verify(backendClient).cambiarRolUsuario(eq(7), captor.capture());
        assertThat(captor.getValue()).isEqualTo(new CambiarRolRequest("ADMIN_CLUB"));
    }

    @Test
    void obtenerCategoriasDelegaYSerializaAsignadasYDisponibles() throws Exception {
        given(backendClient.obtenerCategoriasUsuario(7)).willReturn(categorias());

        mockMvc.perform(get("/usuarios/7/categorias").with(token("ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(7))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.asignadas[0].idClubTemporadaCategoria").value(10))
                .andExpect(jsonPath("$.asignadas[0].idTemporada").value(2))
                .andExpect(jsonPath("$.asignadas[0].anioTemporada").value(2026))
                .andExpect(jsonPath("$.asignadas[0].temporadaActiva").value(true))
                .andExpect(jsonPath("$.asignadas[0].idCategoria").value(5))
                .andExpect(jsonPath("$.asignadas[0].categoria").value("Sub 14"))
                .andExpect(jsonPath("$.asignadas[0].activa").value(true))
                .andExpect(jsonPath("$.asignadas[0].rolEnCategoria").value("DELEGADO"))
                .andExpect(jsonPath("$.disponibles[0].idClubTemporadaCategoria").value(11))
                .andExpect(jsonPath("$.disponibles[0].idTemporada").value(2))
                .andExpect(jsonPath("$.disponibles[0].anioTemporada").value(2026))
                .andExpect(jsonPath("$.disponibles[0].temporadaActiva").value(true))
                .andExpect(jsonPath("$.disponibles[0].idCategoria").value(6))
                .andExpect(jsonPath("$.disponibles[0].categoria").value("Sub 16"))
                .andExpect(jsonPath("$.disponibles[0].activa").value(true));

        verify(backendClient).obtenerCategoriasUsuario(7);
    }

    @Test
    void asignarCategoriasDelegaElBodyYDevuelveLasCategorias() throws Exception {
        given(backendClient.asignarCategoriasUsuario(eq(7), any())).willReturn(categorias());
        String body = """
                {
                  "categorias": [
                    {"idClubTemporadaCategoria": 10, "rolEnCategoria": "DELEGADO"},
                    {"idClubTemporadaCategoria": 11, "rolEnCategoria": null}
                  ]
                }
                """;

        mockMvc.perform(put("/usuarios/7/categorias")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body)
                        .with(token("ADMIN_CLUB")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idUsuario").value(7))
                .andExpect(jsonPath("$.rolVigente").value("DELEGADO"))
                .andExpect(jsonPath("$.asignadas[0].rolEnCategoria").value("DELEGADO"))
                .andExpect(jsonPath("$.disponibles[0].categoria").value("Sub 16"));

        ArgumentCaptor<AsignarCategoriasRequest> captor = ArgumentCaptor.forClass(AsignarCategoriasRequest.class);
        verify(backendClient).asignarCategoriasUsuario(eq(7), captor.capture());
        assertThat(captor.getValue().categorias()).containsExactly(
                new CategoriaAsignacionRequest(10, "DELEGADO"),
                new CategoriaAsignacionRequest(11, null));
    }

    @Test
    void sinTokenDevuelve401ConEnvelope() throws Exception {
        mockMvc.perform(get("/usuarios"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("bff_401"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());

        verifyNoInteractions(backendClient);
    }

    @ParameterizedTest
    @ValueSource(strings = {"DELEGADO", "TESORERO"})
    void rolInsuficienteDevuelve403ConEnvelope(String rol) throws Exception {
        mockMvc.perform(get("/usuarios").with(token(rol)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("bff_403"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());

        verifyNoInteractions(backendClient);
    }

    @ParameterizedTest
    @ValueSource(strings = {"ADMIN_CLUB", "SUPERADMIN"})
    void rolPermitidoDelegaEnElBackend(String rol) throws Exception {
        given(backendClient.listarUsuarios(null, null, null)).willReturn(List.of());

        mockMvc.perform(get("/usuarios").with(token(rol)))
                .andExpect(status().isOk());

        verify(backendClient).listarUsuarios(null, null, null);
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 403, 404, 409, 422})
    void errorDelBackendSePropagaConMismoStatusMensajeYCode(int upstreamStatus) throws Exception {
        FeignException upstreamError = feignHttpError(upstreamStatus,
                "{\"status\":" + upstreamStatus + ",\"message\":\"Mensaje del backend\"}");
        given(backendClient.obtenerUsuario(7)).willThrow(upstreamError);

        mockMvc.perform(get("/usuarios/7").with(token("ADMIN_CLUB")))
                .andExpect(status().is(upstreamStatus))
                .andExpect(jsonPath("$.status").value(upstreamStatus))
                .andExpect(jsonPath("$.code").value("bff_" + upstreamStatus))
                .andExpect(jsonPath("$.message").value("Mensaje del backend"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());
    }

    @Test
    void siElBackendNoRespondeDevuelve502() throws Exception {
        given(backendClient.obtenerUsuario(7)).willThrow(feignConnectionError());

        mockMvc.perform(get("/usuarios/7").with(token("ADMIN_CLUB")))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.code").value("bff_502"))
                .andExpect(jsonPath("$.message").value("El servicio interno no se encuentra disponible"));
    }
}
