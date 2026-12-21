package com.clubes.bff.web;

import java.time.LocalDate;

/**
 * Tramo del historial de roles de un usuario.
 */
public record RolHistorialResponse(
        String rol,
        LocalDate fechaInicio,
        LocalDate fechaFin
) {
}
