package com.clubes.backend.error;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.UUID;
import org.springframework.util.StringUtils;

public final class CorrelationIdResolver {

    public static final String HEADER_NAME = "X-Correlation-Id";
    public static final String REQUEST_ATTRIBUTE = CorrelationIdResolver.class.getName() + ".CORRELATION_ID";

    private CorrelationIdResolver() {
    }

    public static String resolve(HttpServletRequest request, HttpServletResponse response) {
        if (request != null) {
            Object existingAttr = request.getAttribute(REQUEST_ATTRIBUTE);
            if (existingAttr instanceof String attrStr && StringUtils.hasText(attrStr)) {
                setResponseHeader(response, attrStr);
                return attrStr;
            }
            String header = request.getHeader(HEADER_NAME);
            if (StringUtils.hasText(header)) {
                request.setAttribute(REQUEST_ATTRIBUTE, header);
                setResponseHeader(response, header);
                return header;
            }
        }
        String generated = UUID.randomUUID().toString();
        if (request != null) {
            request.setAttribute(REQUEST_ATTRIBUTE, generated);
        }
        setResponseHeader(response, generated);
        return generated;
    }

    private static void setResponseHeader(HttpServletResponse response, String correlationId) {
        if (response != null) {
            response.setHeader(HEADER_NAME, correlationId);
        }
    }
}