package com.clubes.backend.security;

import com.clubes.backend.error.ApiErrorResponse;
import com.clubes.backend.error.CorrelationIdResolver;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Filtro que resuelve y expone el {@link TenantContext} por cada request autenticado con JWT,
 * limpiando el {@link TenantContextHolder} al finalizar.
 *
 * <p>Sus rechazos (usuario inactivo, sin vincular, alcance invalido) se escriben con el mismo
 * envelope de errores que usa el resto del servicio, con su {@code correlationId}.
 */
public class TenantContextFilter extends OncePerRequestFilter {

    private final TenantContextResolver tenantContextResolver;
    private final ObjectMapper objectMapper;

    public TenantContextFilter(TenantContextResolver tenantContextResolver, ObjectMapper objectMapper) {
        this.tenantContextResolver = tenantContextResolver;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication instanceof JwtAuthenticationToken jwtAuth && jwtAuth.isAuthenticated()) {
                TenantContext context = tenantContextResolver.resolve(jwtAuth);
                TenantContextHolder.set(context);
            }
            filterChain.doFilter(request, response);
        } catch (AccessDeniedException ex) {
            if (response.isCommitted()) {
                throw ex;
            }
            writeForbidden(request, response, ex);
        } finally {
            TenantContextHolder.clear();
        }
    }

    private void writeForbidden(
            HttpServletRequest request,
            HttpServletResponse response,
            AccessDeniedException ex
    ) throws IOException {
        String correlationId = CorrelationIdResolver.resolve(request, response);
        String message = ex.getMessage() != null ? ex.getMessage() : "Acceso denegado";
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(
                response.getOutputStream(),
                ApiErrorResponse.of(HttpStatus.FORBIDDEN, message, correlationId)
        );
    }
}
