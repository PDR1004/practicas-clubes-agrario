import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight, Info, Moon, Sun } from 'lucide-react'
import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import { UserAvatar } from '../../core/auth/UserAvatar.tsx'
import { HOME_PATH } from '../../core/constants/navigation.ts'
import { useTheme, type Theme } from '../../core/theme/ThemeContext.tsx'
import styles from './cuenta.module.css'

type CuentaTab = 'perfil' | 'apariencia'

const TABS: readonly { id: CuentaTab; label: string }[] = [
  { id: 'perfil', label: 'Perfil' },
  { id: 'apariencia', label: 'Apariencia' },
]

const OPCIONES_TEMA: readonly {
  value: Theme
  label: string
  icon: typeof Sun
}[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
]

/**
 * Configuracion de la cuenta con dos pestanas locales: Perfil (solo lectura
 * hasta que exista endpoint de autoservicio) y Apariencia (tema claro/oscuro
 * sincronizado con `ThemeContext`). Al entrar siempre abre Perfil.
 */
export function ConfiguracionPage() {
  const user = useCurrentUser()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState<CuentaTab>('perfil')
  const tabRefs = useRef<Record<CuentaTab, HTMLButtonElement | null>>({
    perfil: null,
    apariencia: null,
  })

  const seleccionarTab = (tab: CuentaTab) => {
    setActiveTab(tab)
  }

  const manejarTeclasTab = (event: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
      return
    }
    event.preventDefault()
    let siguiente = indice
    if (event.key === 'ArrowRight') {
      siguiente = (indice + 1) % TABS.length
    } else if (event.key === 'ArrowLeft') {
      siguiente = (indice - 1 + TABS.length) % TABS.length
    } else if (event.key === 'Home') {
      siguiente = 0
    } else if (event.key === 'End') {
      siguiente = TABS.length - 1
    }
    const tab = TABS[siguiente]
    if (tab) {
      seleccionarTab(tab.id)
      tabRefs.current[tab.id]?.focus()
    }
  }

  return (
    <section className={styles.page} aria-label="Configuración de la cuenta">
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <ol className={styles.breadcrumbList}>
          <li className={styles.breadcrumbItem}>
            <Link to={HOME_PATH} className={styles.breadcrumbLink}>
              Inicio
            </Link>
            <span className={styles.breadcrumbSeparator} aria-hidden="true">
              <ChevronRight size={14} />
            </span>
          </li>
          <li className={styles.breadcrumbItem}>
            <span className={styles.breadcrumbCurrent} aria-current="page">
              Configuración
            </span>
          </li>
        </ol>
      </nav>

      <div className={styles.tabs} role="tablist" aria-label="Configuración de la cuenta">
        {TABS.map((tab, indice) => {
          const seleccionada = activeTab === tab.id
          return (
            <button
              key={tab.id}
              ref={(nodo) => {
                tabRefs.current[tab.id] = nodo
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              className={styles.tab}
              aria-selected={seleccionada}
              aria-controls={`panel-${tab.id}`}
              tabIndex={seleccionada ? 0 : -1}
              onClick={() => seleccionarTab(tab.id)}
              onKeyDown={(event) => manejarTeclasTab(event, indice)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'perfil' ? (
        <div
          id="panel-perfil"
          className={styles.tabPanel}
          role="tabpanel"
          aria-labelledby="tab-perfil"
        >
          <div className={styles.tabIntro}>
            <UserAvatar user={user} size="lg" />
            <div className={styles.tabIntroText}>
              <h1>Perfil</h1>
              <p className={styles.subtitle}>Actualizá tu información personal.</p>
            </div>
          </div>

          <div className={styles.notice} role="note">
            <Info size={16} aria-hidden="true" />
            <p>
              La edición está deshabilitada por ahora: el backend todavía no expone un endpoint
              para actualizar tu propio perfil.
            </p>
          </div>

          <form
            className={styles.form}
            aria-label="Datos del perfil"
            onSubmit={(event) => event.preventDefault()}
          >
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-nombre">
                  Nombre
                </label>
                <input
                  id="perfil-nombre"
                  className={styles.input}
                  type="text"
                  value={user.nombre ?? ''}
                  readOnly
                  disabled
                  autoComplete="off"
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-apellido">
                  Apellido
                </label>
                <input
                  id="perfil-apellido"
                  className={styles.input}
                  type="text"
                  value={user.apellido ?? ''}
                  readOnly
                  disabled
                  autoComplete="off"
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-email">
                  Email
                </label>
                <input
                  id="perfil-email"
                  className={styles.input}
                  type="email"
                  value={user.email ?? ''}
                  readOnly
                  disabled
                  autoComplete="off"
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-telefono">
                  Teléfono
                </label>
                <input
                  id="perfil-telefono"
                  className={styles.input}
                  type="tel"
                  value={user.telefono ?? ''}
                  readOnly
                  disabled
                  autoComplete="off"
                />
              </div>
            </div>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton} disabled>
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div
          id="panel-apariencia"
          className={styles.tabPanel}
          role="tabpanel"
          aria-labelledby="tab-apariencia"
        >
          <div className={styles.pageHeader}>
            <h1>Apariencia</h1>
            <p className={styles.subtitle}>Personalizá el tema visual de la plataforma.</p>
          </div>

          <section aria-labelledby="tema-titulo">
            <h2 id="tema-titulo" className={styles.sectionHeading}>
              Tema
            </h2>
            <div className={styles.themeGrid}>
              {OPCIONES_TEMA.map((opcion) => {
                const Icono = opcion.icon
                const activa = theme === opcion.value
                return (
                  <button
                    key={opcion.value}
                    type="button"
                    className={styles.themeCard}
                    aria-pressed={activa}
                    onClick={() => setTheme(opcion.value)}
                  >
                    <span className={styles.themeCardTop}>
                      <span className={styles.themeIcon}>
                        <Icono aria-hidden="true" />
                      </span>
                      {activa ? (
                        <span className={styles.themeCheck} aria-hidden="true">
                          <Check />
                        </span>
                      ) : (
                        <span className={styles.themeCheckIdle} aria-hidden="true" />
                      )}
                    </span>
                    <span className={styles.themeCardLabel}>{opcion.label}</span>
                  </button>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
