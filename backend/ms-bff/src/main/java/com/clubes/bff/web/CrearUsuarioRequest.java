package com.clubes.bff.web;

/**
 * Body de {@code POST /usuarios}. Espeja el request de {@code ms-backend} sin validaciones locales;
 * el backend es la autoridad del contrato.
 */
public record CrearUsuarioRequest(
        String username,
        String email,
        String nombre,
        String apellido,
        String telefono,
        String dni,
        String passwordInicial,
        String rol,
        Integer idClub,
        Integer idLiga
) {
}
