import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Check, Moon, Sun } from 'lucide-react'
import {
  useCurrentUser,
  useUpdateCurrentUser,
} from '../../core/auth/CurrentUserGate.tsx'
import { UserAvatar } from '../../core/auth/UserAvatar.tsx'
import { actualizarPerfil, type ActualizarPerfilPayload, type AuthMeResponse } from '../../core/auth/authMe.ts'
import { HOME_PATH } from '../../core/constants/navigation.ts'
import { Breadcrumb } from '../../core/layout/Breadcrumb.tsx'
import { useTheme, type Theme } from '../../core/theme/ThemeContext.tsx'
import styles from './cuenta.module.css'

type CuentaTab = 'perfil' | 'apariencia'

type PerfilFormulario = {
  nombre: string
  apellido: string
  email: string
  telefono: string
}

type PerfilErrores = Partial<Record<keyof PerfilFormulario, string>>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function formularioDesdeUsuario(user: AuthMeResponse): PerfilFormulario {
  return {
    nombre: user.nombre ?? '',
    apellido: user.apellido ?? '',
    email: user.email ?? '',
    telefono: user.telefono ?? '',
  }
}

function validarPerfil(formulario: PerfilFormulario): PerfilErrores {
  const errores: PerfilErrores = {}
  const nombre = formulario.nombre.trim()
  const apellido = formulario.apellido.trim()
  const email = formulario.email.trim()
  const telefono = formulario.telefono.trim()

  if (!nombre) {
    errores.nombre = 'El nombre es obligatorio.'
  } else if (nombre.length > 100) {
    errores.nombre = 'El nombre no puede superar los 100 caracteres.'
  }

  if (!apellido) {
    errores.apellido = 'El apellido es obligatorio.'
  } else if (apellido.length > 100) {
    errores.apellido = 'El apellido no puede superar los 100 caracteres.'
  }

  if (!email) {
    errores.email = 'El email es obligatorio.'
  } else if (email.length > 150) {
    errores.email = 'El email no puede superar los 150 caracteres.'
  } else if (!EMAIL_PATTERN.test(email)) {
    errores.email = 'El email no tiene un formato válido.'
  }

  if (telefono.length > 30) {
    errores.telefono = 'El teléfono no puede superar los 30 caracteres.'
  }

  return errores
}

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
 * Configuracion de la cuenta con dos pestanas locales: Perfil (autoservicio
 * contra `PATCH /api/auth/me`) y Apariencia (tema claro/oscuro sincronizado con
 * `ThemeContext`). Al entrar siempre abre Perfil.
 */
export function ConfiguracionPage() {
  const user = useCurrentUser()
  const updateUser = useUpdateCurrentUser()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState<CuentaTab>('perfil')
  const [formulario, setFormulario] = useState<PerfilFormulario>(() =>
    formularioDesdeUsuario(user),
  )
  const [errores, setErrores] = useState<PerfilErrores>({})
  const [errorApi, setErrorApi] = useState<string | null>(null)
  const [mensajeExito, setMensajeExito] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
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

  const actualizarCampo = (campo: keyof PerfilFormulario, valor: string) => {
    setFormulario((previo) => ({ ...previo, [campo]: valor }))
    setErrores((previos) => {
      if (!(campo in previos)) {
        return previos
      }
      const siguientes = { ...previos }
      delete siguientes[campo]
      return siguientes
    })
    setErrorApi(null)
    setMensajeExito(null)
  }

  const guardarPerfil = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (guardando) {
      return
    }

    const erroresValidacion = validarPerfil(formulario)
    if (Object.keys(erroresValidacion).length > 0) {
      setErrores(erroresValidacion)
      setErrorApi(null)
      setMensajeExito(null)
      return
    }

    const payload: ActualizarPerfilPayload = {
      nombre: formulario.nombre.trim(),
      apellido: formulario.apellido.trim(),
      email: formulario.email.trim(),
      telefono: formulario.telefono.trim(),
    }

    setErrores({})
    setErrorApi(null)
    setMensajeExito(null)
    setGuardando(true)

    try {
      const actualizado = await actualizarPerfil(payload)
      updateUser(actualizado)
      setFormulario(formularioDesdeUsuario(actualizado))
      setMensajeExito('Perfil actualizado correctamente.')
    } catch (error: unknown) {
      setErrorApi(
        error instanceof Error ? error.message : 'No se pudo actualizar el perfil.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className={styles.page} aria-label="Configuración de la cuenta">
      <Breadcrumb
        items={[
          { label: 'Inicio', to: HOME_PATH },
          { label: 'Configuración' },
        ]}
      />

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

          {errorApi ? (
            <div className={styles.feedbackError} role="alert">
              {errorApi}
            </div>
          ) : null}

          {mensajeExito ? (
            <div className={styles.feedbackSuccess} role="status">
              {mensajeExito}
            </div>
          ) : null}

          <form
            className={styles.form}
            aria-label="Datos del perfil"
            onSubmit={guardarPerfil}
            noValidate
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
                  value={formulario.nombre}
                  onChange={(event) => actualizarCampo('nombre', event.target.value)}
                  required
                  maxLength={100}
                  autoComplete="given-name"
                  aria-invalid={errores.nombre ? 'true' : undefined}
                  aria-describedby={errores.nombre ? 'perfil-nombre-error' : undefined}
                />
                {errores.nombre ? (
                  <p id="perfil-nombre-error" className={styles.fieldError} role="alert">
                    {errores.nombre}
                  </p>
                ) : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-apellido">
                  Apellido
                </label>
                <input
                  id="perfil-apellido"
                  className={styles.input}
                  type="text"
                  value={formulario.apellido}
                  onChange={(event) => actualizarCampo('apellido', event.target.value)}
                  required
                  maxLength={100}
                  autoComplete="family-name"
                  aria-invalid={errores.apellido ? 'true' : undefined}
                  aria-describedby={errores.apellido ? 'perfil-apellido-error' : undefined}
                />
                {errores.apellido ? (
                  <p id="perfil-apellido-error" className={styles.fieldError} role="alert">
                    {errores.apellido}
                  </p>
                ) : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-email">
                  Email
                </label>
                <input
                  id="perfil-email"
                  className={styles.input}
                  type="email"
                  value={formulario.email}
                  onChange={(event) => actualizarCampo('email', event.target.value)}
                  required
                  maxLength={150}
                  autoComplete="email"
                  aria-invalid={errores.email ? 'true' : undefined}
                  aria-describedby={errores.email ? 'perfil-email-error' : undefined}
                />
                {errores.email ? (
                  <p id="perfil-email-error" className={styles.fieldError} role="alert">
                    {errores.email}
                  </p>
                ) : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="perfil-telefono">
                  Teléfono
                </label>
                <input
                  id="perfil-telefono"
                  className={styles.input}
                  type="tel"
                  value={formulario.telefono}
                  onChange={(event) => actualizarCampo('telefono', event.target.value)}
                  maxLength={30}
                  autoComplete="tel"
                  aria-invalid={errores.telefono ? 'true' : undefined}
                  aria-describedby={errores.telefono ? 'perfil-telefono-error' : undefined}
                />
                {errores.telefono ? (
                  <p id="perfil-telefono-error" className={styles.fieldError} role="alert">
                    {errores.telefono}
                  </p>
                ) : null}
              </div>
            </div>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton} disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar cambios'}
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
