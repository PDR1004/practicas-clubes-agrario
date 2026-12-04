package com.clubes.backend.error;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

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

    @ExceptionHandler({ConflictException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ApiErrorResponse> handleConflict(
            Exception ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String message = ex instanceof ConflictException && ex.getMessage() != null
                ? ex.getMessage()
                : "Conflicto de integridad o unicidad de datos";
        return build(HttpStatus.CONFLICT, message, request, response);
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<ApiErrorResponse> handleBusinessRule(
            BusinessRuleException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), request, response);
    }

    @ExceptionHandler(UpstreamServiceException.class)
    public ResponseEntity<ApiErrorResponse> handleUpstreamService(
            UpstreamServiceException ex,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        return build(HttpStatus.BAD_GATEWAY,
                ex.getMessage() != null ? ex.getMessage() : "El servicio interno no se encuentra disponible",
                request, response);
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
