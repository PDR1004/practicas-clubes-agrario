package com.clubes.bff.web;

import java.util.List;

/**
 * Body de {@code PUT /usuarios/{id}/categorias}.
 */
public record AsignarCategoriasRequest(List<CategoriaAsignacionRequest> categorias) {
}
