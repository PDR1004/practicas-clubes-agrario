import type { RolHistorial } from './types.ts'
import { etiquetaRol } from './usuariosUtils.ts'
import styles from './usuarios.module.css'

type HistorialRolesProps = {
  historial: readonly RolHistorial[]
}

export function HistorialRoles({ historial }: HistorialRolesProps) {
  if (historial.length === 0) {
    return <p className={styles.hint}>Sin historial de roles registrado.</p>
  }

  return (
    <div className={styles.tableWrap} role="region" aria-label="Tabla de historial de roles" tabIndex={0}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>Historial de roles del usuario</caption>
        <thead>
          <tr>
            <th scope="col">Rol</th>
            <th scope="col">Fecha de inicio</th>
            <th scope="col">Fecha de fin</th>
          </tr>
        </thead>
        <tbody>
          {historial.map((item, index) => (
            <tr key={`${item.rol}-${item.fechaInicio ?? 'sin-inicio'}-${index}`}>
              <td>{etiquetaRol(item.rol)}</td>
              <td>{item.fechaInicio ?? '—'}</td>
              <td>{item.fechaFin ?? 'Vigente'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
