package com.clubes.bff.client;

import com.clubes.bff.web.ActualizarPerfilRequest;
import com.clubes.bff.web.ActualizarUsuarioRequest;
import com.clubes.bff.web.AsignarCategoriasRequest;
import com.clubes.bff.web.AuthMeResponse;
import com.clubes.bff.web.CambiarRolRequest;
import com.clubes.bff.web.CategoriasUsuarioResponse;
import com.clubes.bff.web.CrearUsuarioRequest;
import com.clubes.bff.web.UsuarioDetalleResponse;
import com.clubes.bff.web.UsuarioResumenResponse;
import java.util.List;
import java.util.Map;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "ms-backend", url = "${clients.ms-backend.url}")
public interface BackendClient {

    @GetMapping("/ping")
    Map<String, Object> ping();

    @GetMapping("/auth/me")
    AuthMeResponse authMe();

    @PatchMapping("/auth/me")
    AuthMeResponse actualizarPerfil(@RequestBody ActualizarPerfilRequest request);

    @GetMapping("/usuarios")
    List<UsuarioResumenResponse> listarUsuarios(
            @RequestParam(required = false) String rol,
            @RequestParam(required = false) Boolean activo,
            @RequestParam(required = false) String q
    );

    @PostMapping("/usuarios")
    ResponseEntity<UsuarioDetalleResponse> crearUsuario(@RequestBody CrearUsuarioRequest request);

    @GetMapping("/usuarios/{id}")
    UsuarioDetalleResponse obtenerUsuario(@PathVariable("id") Integer id);

    @PatchMapping("/usuarios/{id}")
    UsuarioDetalleResponse actualizarUsuario(
            @PathVariable("id") Integer id,
            @RequestBody ActualizarUsuarioRequest request
    );

    @PatchMapping("/usuarios/{id}/rol")
    UsuarioDetalleResponse cambiarRolUsuario(
            @PathVariable("id") Integer id,
            @RequestBody CambiarRolRequest request
    );

    @GetMapping("/usuarios/{id}/categorias")
    CategoriasUsuarioResponse obtenerCategoriasUsuario(@PathVariable("id") Integer id);

    @PutMapping("/usuarios/{id}/categorias")
    CategoriasUsuarioResponse asignarCategoriasUsuario(
            @PathVariable("id") Integer id,
            @RequestBody AsignarCategoriasRequest request
    );
}
