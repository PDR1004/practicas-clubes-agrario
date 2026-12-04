import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Configuracion de pruebas separada de vite.config.ts para que el build de produccion
// no dependa de las herramientas de test.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Mismos valores que .env.development. En modo test Vite no los carga, y la
    // configuracion de la app falla a proposito si falta una variable.
    env: {
      VITE_KEYCLOAK_URL: 'https://clubes.local/auth',
      VITE_KEYCLOAK_REALM: 'clubes',
      VITE_KEYCLOAK_CLIENT_ID: 'clubes-fe',
      VITE_API_BASE_URL: '/api',
    },
  },
})
