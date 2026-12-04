import { Link } from 'react-router-dom'
import { HOME_PATH } from '../../core/constants/navigation.ts'

export function UnauthorizedPage() {
  return (
    <section>
      <h1>Sin autorizacion</h1>
      <p>Tu usuario no tiene permiso para ver esta seccion.</p>
      <Link to={HOME_PATH}>Volver al inicio</Link>
    </section>
  )
}
