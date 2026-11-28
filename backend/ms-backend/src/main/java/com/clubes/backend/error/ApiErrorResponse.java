package com.clubes.backend.error;

import org.springframework.http.HttpStatus;

public record ApiErrorResponse(
        int status,
        String code,
        String description,
        String message,
        String correlationId
) {
    public static ApiErrorResponse of(HttpStatus status, String message, String correlationId) {
        return new ApiErrorResponse(
                status.value(),
                "bff_" + status.value(),
                status.getReasonPhrase(),
                message,
                correlationId
        );
    }
}
