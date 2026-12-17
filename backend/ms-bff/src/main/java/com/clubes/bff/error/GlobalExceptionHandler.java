package com.clubes.bff.error;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import feign.FeignException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private final ObjectMapper objectMapper;

    public GlobalExceptionHandler(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @ExceptionHandler({
            MethodArgumentNotValidException.class,
            HttpMessageNotReadableException.class,
            MissingServletRequestParameterException.class,
            MethodArgumentTypeMismatchException.class,
            IllegalArgumentException.class
    })
    public ResponseEntity<ApiErrorResponse> handleBadRequest(
            Exception ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String message = ex instanceof MethodArgumentNotValidException manv
                && manv.getBindingResult().getFieldError() != null
                ? manv.getBindingResult().getFieldError().getDefaultMessage()
                : ex.getMessage();
        return build(HttpStatus.BAD_REQUEST, message != null ? message : "Solicitud invalida", request, response);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ApiErrorResponse> handleUnauthorized(
            AuthenticationException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.UNAUTHORIZED,
                ex.getMessage() != null ? ex.getMessage() : "No autenticado", request, response);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiErrorResponse> handleForbidden(
            AccessDeniedException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.FORBIDDEN,
                ex.getMessage() != null ? ex.getMessage() : "Acceso denegado", request, response);
    }

    @ExceptionHandler({ResourceNotFoundException.class, NoResourceFoundException.class})
    public ResponseEntity<ApiErrorResponse> handleNotFound(
            Exception ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.NOT_FOUND,
                ex.getMessage() != null ? ex.getMessage() : "Recurso no encontrado", request, response);
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ApiErrorResponse> handleConflict(
            ConflictException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.CONFLICT, ex.getMessage(), request, response);
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<ApiErrorResponse> handleBusinessRule(
            BusinessRuleException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), request, response);
    }

    @ExceptionHandler(FeignException.class)
    public ResponseEntity<ApiErrorResponse> handleFeignException(
            FeignException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        HttpStatus upstreamStatus = resolveUpstreamClientError(ex);
        if (upstreamStatus != null) {
            return build(upstreamStatus, extractUpstreamMessage(ex, upstreamStatus), request, response);
        }
        return build(HttpStatus.BAD_GATEWAY, "El servicio interno no se encuentra disponible", request, response);
    }

    /**
     * Si el backend respondio con un 4xx, el BFF devuelve ese mismo status con el mensaje del backend.
     * Un 5xx, un timeout o una caida de conexion quedan como 502.
     */
    private HttpStatus resolveUpstreamClientError(FeignException ex) {
        int rawStatus = ex.status();
        if (rawStatus < 400 || rawStatus >= 500) {
            return null;
        }
        return HttpStatus.resolve(rawStatus);
    }

    private String extractUpstreamMessage(FeignException ex, HttpStatus status) {
        try {
            String body = ex.contentUTF8();
            if (StringUtils.hasText(body)) {
                JsonNode message = objectMapper.readTree(body).get("message");
                if (message != null && message.isTextual() && StringUtils.hasText(message.asText())) {
                    return message.asText();
                }
            }
        } catch (Exception ignored) {
            // El cuerpo no era JSON valido: se usa el motivo del status como mensaje.
        }
        return status.getReasonPhrase();
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpected(
            Exception ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Error interno del servidor", request, response);
    }

    private ResponseEntity<ApiErrorResponse> build(
            HttpStatus status,
            String message,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String correlationId = CorrelationIdResolver.resolve(request, response);
        return ResponseEntity.status(status)
                .header(CorrelationIdResolver.HEADER_NAME, correlationId)
                .body(ApiErrorResponse.of(status, message, correlationId));
    }
}