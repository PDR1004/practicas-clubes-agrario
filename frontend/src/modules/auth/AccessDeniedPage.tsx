type AccessDeniedPageProps = {
  /** Motivo devuelto por el backend en el envelope (p. ej. "El usuario se encuentra inactivo"). */
  message: string
  onLogout: () => void
}

/**
 * Pantalla de CA2 (HU14): el usuario existe en Keycloak pero el backend lo rechaza
 * (inactivo o sin registro vinculado). No se muestran el menu ni las vistas protegidas.
 */
export function AccessDeniedPage({ message, onLogout }: AccessDeniedPageProps) {
  return (
    <section>
      <h1>Acceso denegado</h1>
      <p>{message}</p>
      <button type="button" onClick={onLogout}>
        Salir
      </button>
    </section>
  )
}
