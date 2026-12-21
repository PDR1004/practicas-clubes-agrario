package com.clubes.bff.web;

/**
 * Categoria operativa asignada a un usuario.
 */
public record CategoriaAsignadaResponse(
        Integer idClubTemporadaCategoria,
        Integer idTemporada,
        Integer anioTemporada,
        boolean temporadaActiva,
        Integer idCategoria,
        String categoria,
        boolean activa,
        String rolEnCategoria
) {
}
