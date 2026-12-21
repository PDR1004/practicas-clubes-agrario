package com.clubes.bff.web;

import java.util.List;

/**
 * Respuesta de {@code GET/PUT /usuarios/{id}/categorias} con asignadas y disponibles.
 */
public record CategoriasUsuarioResponse(
        Integer idUsuario,
        String rolVigente,
        List<CategoriaAsignadaResponse> asignadas,
        List<CategoriaDisponibleResponse> disponibles
) {
}
