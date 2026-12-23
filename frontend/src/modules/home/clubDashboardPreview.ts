import { CalendarCheck, Layers, Users, Wallet, type LucideIcon } from 'lucide-react'

export type ClubDashboardMetricId = 'jugadores' | 'recaudacion' | 'partidos' | 'categorias'

export type ClubDashboardPreviewMetric = {
  id: ClubDashboardMetricId
  title: string
  value: string
  subtitle: string
  icon: LucideIcon
  actionPath?: string
}

/**
 * Valores demostrativos del resumen institucional para usuarios de Club.
 * Aislados para reemplazarlos por métricas reales cuando existan endpoints
 * de resumen en ms-backend / ms-bff.
 */
export const CLUB_DASHBOARD_PREVIEW_METRICS: readonly ClubDashboardPreviewMetric[] = [
  {
    id: 'jugadores',
    title: 'Jugadores activos',
    value: '248',
    subtitle: '+12 este mes',
    icon: Users,
    actionPath: '/padron',
  },
  {
    id: 'recaudacion',
    title: 'Recaudación',
    value: '85%',
    subtitle: 'Cuotas del período',
    icon: Wallet,
    actionPath: '/cuotas',
  },
  {
    id: 'partidos',
    title: 'Partidos disputados',
    value: '32',
    subtitle: 'Temporada actual',
    icon: CalendarCheck,
    actionPath: '/partidos',
  },
  {
    id: 'categorias',
    title: 'Categorías',
    value: '8',
    subtitle: 'Planteles activos',
    icon: Layers,
  },
]
