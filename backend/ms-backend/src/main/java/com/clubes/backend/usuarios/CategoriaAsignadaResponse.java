package com.clubes.backend.usuarios;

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
