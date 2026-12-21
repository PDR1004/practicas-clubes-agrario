package com.clubes.bff.web;

import com.clubes.bff.client.BackendClient;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoints de gestion de usuarios. Ruta publica: {@code /api/usuarios...} (Nginx reescribe a
 * {@code /bff/usuarios...}); el BFF delega en {@code ms-backend} ({@code /backend/usuarios...}) y
 * mantiene al backend como autoridad de negocio, tenant y roles.
 * Contrato: {@code docs/API-CONTRATO.md} §5.2.
 */
@RestController
@RequestMapping("/usuarios")
@PreAuthorize("hasAnyRole('SUPERADMIN', 'ADMIN_CLUB')")
public class UsuariosController {

    private final BackendClient backendClient;

    public UsuariosController(BackendClient backendClient) {
        this.backendClient = backendClient;
    }

    @GetMapping
    public List<UsuarioResumenResponse> listar(
            @RequestParam(required = false) String rol,
            @RequestParam(required = false) Boolean activo,
            @RequestParam(required = false) String q
    ) {
        return backendClient.listarUsuarios(rol, activo, q);
    }

    @PostMapping
    public ResponseEntity<UsuarioDetalleResponse> crear(@RequestBody CrearUsuarioRequest request) {
        return backendClient.crearUsuario(request);
    }

    @GetMapping("/{id}")
    public UsuarioDetalleResponse obtener(@PathVariable Integer id) {
        return backendClient.obtenerUsuario(id);
    }

    @PatchMapping("/{id}")
    public UsuarioDetalleResponse actualizar(
            @PathVariable Integer id,
            @RequestBody ActualizarUsuarioRequest request
    ) {
        return backendClient.actualizarUsuario(id, request);
    }

    @PatchMapping("/{id}/rol")
    public UsuarioDetalleResponse cambiarRol(
            @PathVariable Integer id,
            @RequestBody CambiarRolRequest request
    ) {
        return backendClient.cambiarRolUsuario(id, request);
    }

    @GetMapping("/{id}/categorias")
    public CategoriasUsuarioResponse obtenerCategorias(@PathVariable Integer id) {
        return backendClient.obtenerCategoriasUsuario(id);
    }

    @PutMapping("/{id}/categorias")
    public CategoriasUsuarioResponse asignarCategorias(
            @PathVariable Integer id,
            @RequestBody AsignarCategoriasRequest request
    ) {
        return backendClient.asignarCategoriasUsuario(id, request);
    }
}
