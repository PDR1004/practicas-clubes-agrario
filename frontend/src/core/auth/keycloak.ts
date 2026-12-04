import Keycloak from 'keycloak-js'
import { env } from '../config/env.ts'

/**
 * Instancia unica del cliente. keycloak-js admite un solo init por instancia,
 * asi que el provider la comparte en lugar de crear una por render.
 */
export const keycloak = new Keycloak({
  url: env.keycloakUrl,
  realm: env.keycloakRealm,
  clientId: env.keycloakClientId,
})

let initPromise: Promise<boolean> | null = null

/**
 * Inicializa Keycloak una sola vez, incluso si React monta el efecto dos veces en StrictMode.
 * Con `login-required` el navegador se va a Keycloak antes de que la app se renderice.
 */
export function initKeycloak(): Promise<boolean> {
  initPromise ??= keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
  })
  return initPromise
}
