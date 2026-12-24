package com.clubes.backend.auth;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final CurrentUserService currentUserService;

    public AuthController(CurrentUserService currentUserService) {
        this.currentUserService = currentUserService;
    }

    @GetMapping("/me")
    public AuthMeResponse me() {
        return currentUserService.getCurrentUser();
    }

    @PatchMapping("/me")
    public AuthMeResponse actualizarPerfil(@RequestBody ActualizarPerfilRequest request) {
        return currentUserService.actualizarPerfil(request);
    }
}
