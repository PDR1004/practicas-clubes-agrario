package com.clubes.backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Documentacion OpenAPI de ms-backend (springdoc + Swagger UI).
 *
 * <p>Expone {@code /backend/v3/api-docs} y {@code /backend/swagger-ui/index.html}. El esquema
 * {@code bearerAuth} permite pegar el access token de Keycloak en "Authorize" y probar los
 * endpoints protegidos. Se puede apagar con {@code SPRINGDOC_ENABLED=false}.
 */
@Configuration
public class OpenApiConfig {

    private static final String SECURITY_SCHEME_NAME = "bearerAuth";

    @Bean
    public OpenAPI clubesOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Clubes - ms-backend")
                        .description("API de dominio y persistencia. Contrato: docs/API-CONTRATO.md")
                        .version("v1"))
                .addSecurityItem(new SecurityRequirement().addList(SECURITY_SCHEME_NAME))
                .components(new Components().addSecuritySchemes(
                        SECURITY_SCHEME_NAME,
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                ));
    }
}
