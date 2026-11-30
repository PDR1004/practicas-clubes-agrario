import { BrowserRouter } from 'react-router-dom'
import { BASE_PATH } from './core/constants/app.ts'
import { AppRoutes } from './routes.tsx'

/** BASE_PATH termina en `/` para los assets; el basename del router no lo lleva. */
const ROUTER_BASENAME = BASE_PATH.replace(/\/$/, '')

export default function App() {
  return (
    <BrowserRouter basename={ROUTER_BASENAME}>
      <AppRoutes />
    </BrowserRouter>
  )
}
