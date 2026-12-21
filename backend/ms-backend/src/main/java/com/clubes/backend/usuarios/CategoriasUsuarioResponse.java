package com.clubes.backend.usuarios;

import java.util.List;

public record CategoriasUsuarioResponse(
        Integer idUsuario,
        String rolVigente,
        List<CategoriaAsignadaResponse> asignadas,
        List<CategoriaDisponibleResponse> disponibles
) {
}
