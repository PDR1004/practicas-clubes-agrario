package com.clubes.bff.web;

/**
 * Item de asignacion operativa por {@code club_temporada_categoria}.
 */
public record CategoriaAsignacionRequest(
        Integer idClubTemporadaCategoria,
        String rolEnCategoria
) {
}
