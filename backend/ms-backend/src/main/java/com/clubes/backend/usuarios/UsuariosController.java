package com.clubes.backend.usuarios;

import java.net.URI;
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

@RestController
@RequestMapping("/usuarios")
@PreAuthorize("hasAnyRole('SUPERADMIN', 'ADMIN_CLUB')")
public class UsuariosController {

    private final UsuariosService usuariosService;

    public UsuariosController(UsuariosService usuariosService) {
        this.usuariosService = usuariosService;
    }

    @GetMapping
    public List<UsuarioResumenResponse> listar(
            @RequestParam(required = false) String rol,
            @RequestParam(required = false) Boolean activo,
            @RequestParam(required = false) String q
    ) {
        return usuariosService.listar(rol, activo, q);
    }

    @PostMapping
    public ResponseEntity<UsuarioDetalleResponse> crear(@RequestBody CrearUsuarioRequest request) {
        UsuarioDetalleResponse creado = usuariosService.crear(request);
        return ResponseEntity.created(URI.create("/usuarios/" + creado.idUsuario())).body(creado);
    }

    @GetMapping("/{id}")
    public UsuarioDetalleResponse obtener(@PathVariable Integer id) {
        return usuariosService.obtenerDetalle(id);
    }

    @PatchMapping("/{id}")
    public UsuarioDetalleResponse actualizar(
            @PathVariable Integer id,
            @RequestBody ActualizarUsuarioRequest request
    ) {
        return usuariosService.actualizar(id, request);
    }

    @PatchMapping("/{id}/rol")
    public UsuarioDetalleResponse cambiarRol(
            @PathVariable Integer id,
            @RequestBody CambiarRolRequest request
    ) {
        return usuariosService.cambiarRol(id, request);
    }

    @GetMapping("/{id}/categorias")
    public CategoriasUsuarioResponse obtenerCategorias(@PathVariable Integer id) {
        return usuariosService.obtenerCategorias(id);
    }

    @PutMapping("/{id}/categorias")
    public CategoriasUsuarioResponse asignarCategorias(
            @PathVariable Integer id,
            @RequestBody AsignarCategoriasRequest request
    ) {
        return usuariosService.asignarCategorias(id, request);
    }
}
