package com.clubes.bff.web;

/**
 * Categoria activa del club que puede asignarse a un usuario.
 */
public record CategoriaDisponibleResponse(
        Integer idClubTemporadaCategoria,
        Integer idTemporada,
        Integer anioTemporada,
        boolean temporadaActiva,
        Integer idCategoria,
        String categoria,
        boolean activa
) {
}
