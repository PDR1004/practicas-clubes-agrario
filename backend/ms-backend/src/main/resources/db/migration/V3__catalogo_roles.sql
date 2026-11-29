-- V3: catalogo de roles canonicos del realm.
-- Los cinco nombres son los que define ADR-0005 y los que importa Keycloak.
-- Idempotente: la restriccion de unicidad permite reaplicar sin duplicar.
-- La semilla de desarrollo (datos de club, temporada, categorias y usuarios) NO es una
-- migracion: vive en el perfil `seed` y no toca produccion.

ALTER TABLE rol
    ADD CONSTRAINT uq_rol_nombre UNIQUE (nombre);

INSERT INTO rol (nombre) VALUES
    ('SUPERADMIN'),
    ('ADMIN_CLUB'),
    ('TESORERO'),
    ('DELEGADO'),
    ('ENTRENADOR')
ON CONFLICT (nombre) DO NOTHING;
