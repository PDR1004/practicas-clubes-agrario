package com.clubes.bff.error;

public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}