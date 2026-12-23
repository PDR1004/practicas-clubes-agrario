package com.clubes.bff.web;

import com.clubes.bff.client.BackendClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoints autenticados del usuario actual. Rutas publicas: {@code /api/auth/me} (Nginx
 * reescribe a {@code /bff/auth/me}); el BFF delega en {@code ms-backend}
 * ({@code /backend/auth/me}).
 */
@RestController
@RequestMapping("/auth")
public class AuthController {

    private final BackendClient backendClient;

    public AuthController(BackendClient backendClient) {
        this.backendClient = backendClient;
    }

    @GetMapping("/me")
    public AuthMeResponse me() {
        return backendClient.authMe();
    }

    @PatchMapping("/me")
    public AuthMeResponse actualizarPerfil(@RequestBody ActualizarPerfilRequest request) {
        return backendClient.actualizarPerfil(request);
    }
}
