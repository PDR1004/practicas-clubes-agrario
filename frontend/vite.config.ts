import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

/**
 * Variables que la aplicacion necesita si o si. Se validan en build time para que un
 * typo en .env.production falle en CI y no en el navegador del usuario.
 */
const REQUIRED_ENV = [
  'VITE_KEYCLOAK_URL',
  'VITE_KEYCLOAK_REALM',
  'VITE_KEYCLOAK_CLIENT_ID',
  'VITE_API_BASE_URL',
] as const

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const missing = REQUIRED_ENV.filter((key) => !env[key])

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno para el modo "${mode}": ${missing.join(', ')}. ` +
        'Revisa frontend/.env.development o frontend/.env.production.',
    )
  }

  // El SPA se sirve bajo /clubes/ detras de Nginx: ver docs/adr/0007 e infra/nginx/default.conf.
  return {
    base: '/clubes/',
    plugins: [react()],
    server: {
      port: 5173,
    },
  }
})
