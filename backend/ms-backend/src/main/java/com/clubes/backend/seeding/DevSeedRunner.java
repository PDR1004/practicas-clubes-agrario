package com.clubes.backend.seeding;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Ejecuta la semilla de desarrollo y termina el proceso.
 *
 * <p>Solo corre con el perfil {@code seed}, para que nunca se dispare en un arranque normal:
 * {@code SPRING_PROFILES_ACTIVE=seed}.
 */
@Component
@Profile("seed")
public class DevSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevSeedRunner.class);

    private final DevSeedService seedService;
    private final ConfigurableApplicationContext context;

    public DevSeedRunner(DevSeedService seedService, ConfigurableApplicationContext context) {
        this.seedService = seedService;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        Map<String, Integer> filas = seedService.execute();
        log.info("Semilla de desarrollo finalizada. Filas por tabla: {}", filas);
        int codigo = SpringApplication.exit(context, () -> 0);
        System.exit(codigo);
    }
}
