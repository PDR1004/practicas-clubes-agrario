/**
 * Falla al arrancar la aplicacion si falta una variable. Vite reemplaza
 * `import.meta.env.VITE_*` en build time, asi que un typo no se nota hasta runtime;
 * el build ademas valida las mismas variables en vite.config.ts.
 */
export function requiredEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Definila en frontend/.env.development o frontend/.env.production.`,
    )
  }
  return value
}

/**
 * Configuracion de la aplicacion leida del entorno (docs/adr/0007).
 * Ninguna URL de servicio vive en el codigo de los componentes.
 */
export const env = {
  keycloakUrl: requiredEnv('VITE_KEYCLOAK_URL', import.meta.env.VITE_KEYCLOAK_URL),
  keycloakRealm: requiredEnv('VITE_KEYCLOAK_REALM', import.meta.env.VITE_KEYCLOAK_REALM),
  keycloakClientId: requiredEnv('VITE_KEYCLOAK_CLIENT_ID', import.meta.env.VITE_KEYCLOAK_CLIENT_ID),
  apiBaseUrl: requiredEnv('VITE_API_BASE_URL', import.meta.env.VITE_API_BASE_URL),
} as const
