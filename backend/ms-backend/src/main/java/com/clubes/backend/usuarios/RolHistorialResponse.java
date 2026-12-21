package com.clubes.backend.usuarios;

import java.time.LocalDate;

public record RolHistorialResponse(
        String rol,
        LocalDate fechaInicio,
        LocalDate fechaFin
) {
}
