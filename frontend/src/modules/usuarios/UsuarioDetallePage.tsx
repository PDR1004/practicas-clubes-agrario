import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import { Breadcrumb } from '../../core/layout/Breadcrumb.tsx'
import type { Role } from '../../core/models/role.ts'
import { CampoFormulario, SelectCampo } from './CampoFormulario.tsx'
import { HistorialRoles } from './HistorialRoles.tsx'
import { SeccionCategorias } from './SeccionCategorias.tsx'
import { EstadoBadge, RolBadge } from './UsuarioBadges.tsx'
import type { CreacionUsuarioLocationState, UsuarioDetalle } from './types.ts'
import { actualizarUsuario, cambiarRolUsuario, fetchUsuario } from './usuariosApi.ts'
import {
  LONGITUDES_MAXIMAS,
  construirCambiosUsuario,
  describirInstitucion,
  etiquetaRol,
  formEdicionDesdeDetalle,
  mensajeError,
  parsePositiveInt,
  rolesParaCambio,
  usaCategorias,
  validarDatosBasicos,
  type EdicionUsuarioForm,
} from './usuariosUtils.ts'
import styles from './usuarios.module.css'

function leerEstadoCreacion(state: unknown): CreacionUsuarioLocationState | null {
  if (typeof state !== 'object' || state === null) {
    return null
  }
  return state as CreacionUsuarioLocationState
}

export function UsuarioDetallePage() {
  const { id: idParam } = useParams<{ id: string }>()
  const ubicacion = useLocation()
  const usuarioActual = useCurrentUser()
  const actorRol = usuarioActual.rol
  const idUsuario = idParam ? parsePositiveInt(idParam) : null
  const estadoCreacion = leerEstadoCreacion(ubicacion.state)
  const fueCreado = estadoCreacion?.creado === true

  const [detalle, setDetalle] = useState<UsuarioDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [reintento, setReintento] = useState(0)

  const [formulario, setFormulario] = useState<EdicionUsuarioForm | null>(null)
  const [erroresEdicion, setErroresEdicion] = useState<Record<string, string>>({})
  const [guardandoEdicion, setGuardandoEdicion] = useState(false)
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null)
  const [okEdicion, setOkEdicion] = useState<string | null>(null)

  const [nuevoRol, setNuevoRol] = useState<Role | ''>('')
  const [confirmacionRol, setConfirmacionRol] = useState<Role | null>(null)
  const [guardandoRol, setGuardandoRol] = useState(false)
  const [errorRol, setErrorRol] = useState<string | null>(null)
  const [okRol, setOkRol] = useState<string | null>(null)

  const [refreshCategorias, setRefreshCategorias] = useState(0)
  const desplazadoCategorias = useRef(false)

  useEffect(() => {
    if (idUsuario === null) {
      setCargando(false)
      setDetalle(null)
      setFormulario(null)
      setErrorCarga(null)
      return
    }

    let activo = true
    setCargando(true)
    setErrorCarga(null)
    setDetalle(null)
    setFormulario(null)
    setErroresEdicion({})
    setErrorEdicion(null)
    setOkEdicion(null)
    setNuevoRol('')
    setConfirmacionRol(null)
    setErrorRol(null)
    setOkRol(null)

    fetchUsuario(idUsuario)
      .then((usuario) => {
        if (!activo) {
          return
        }
        setDetalle(usuario)
        setFormulario(formEdicionDesdeDetalle(usuario))
        setCargando(false)
      })
      .catch((error: unknown) => {
        if (!activo) {
          return
        }
        setErrorCarga(mensajeError(error, 'No se pudo cargar el usuario'))
        setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [idUsuario, reintento])

  useEffect(() => {
    if (
      fueCreado &&
      !desplazadoCategorias.current &&
      detalle &&
      usaCategorias(detalle.rolVigente)
    ) {
      desplazadoCategorias.current = true
      const nodo = document.getElementById('seccion-categorias')
      nodo?.scrollIntoView?.({ block: 'start' })
    }
  }, [fueCreado, detalle])

  function actualizarCampoEdicion<K extends keyof EdicionUsuarioForm>(
    campo: K,
    valor: EdicionUsuarioForm[K],
  ) {
    setFormulario((previo) => (previo ? { ...previo, [campo]: valor } : previo))
    setErroresEdicion((previos) => {
      if (!(campo in previos)) {
        return previos
      }
      const siguientes = { ...previos }
      delete siguientes[campo as string]
      return siguientes
    })
    setErrorEdicion(null)
    setOkEdicion(null)
  }

  async function enviarEdicion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!detalle || !formulario || guardandoEdicion) {
      return
    }

    const validacion = validarDatosBasicos(formulario)
    if (Object.keys(validacion).length > 0) {
      setErroresEdicion(validacion)
      setOkEdicion(null)
      return
    }

    const payload = construirCambiosUsuario(detalle, formulario)
    if (Object.keys(payload).length === 0) {
      return
    }

    setErroresEdicion({})
    setErrorEdicion(null)
    setOkEdicion(null)
    setGuardandoEdicion(true)

    try {
      const actualizado = await actualizarUsuario(detalle.idUsuario, payload)
      setDetalle(actualizado)
      setFormulario(formEdicionDesdeDetalle(actualizado))
      setOkEdicion('Cambios guardados correctamente.')
    } catch (error: unknown) {
      setErrorEdicion(mensajeError(error, 'No se pudieron guardar los cambios'))
    } finally {
      setGuardandoEdicion(false)
    }
  }

  async function ejecutarCambioRol(rol: Role) {
    if (!detalle || guardandoRol) {
      return
    }

    setGuardandoRol(true)
    setErrorRol(null)
    setOkRol(null)
    setConfirmacionRol(null)

    try {
      const actualizado = await cambiarRolUsuario(detalle.idUsuario, rol)
      setDetalle(actualizado)
      setNuevoRol('')
      setOkRol(`Rol actualizado a ${etiquetaRol(actualizado.rolVigente ?? rol)}.`)
      setRefreshCategorias((valor) => valor + 1)
    } catch (error: unknown) {
      setErrorRol(mensajeError(error, 'No se pudo cambiar el rol'))
    } finally {
      setGuardandoRol(false)
    }
  }

  function enviarCambioRol(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!detalle || !nuevoRol || guardandoRol) {
      return
    }

    if (!usaCategorias(nuevoRol) && detalle.categorias.length > 0) {
      setErrorRol(null)
      setOkRol(null)
      setConfirmacionRol(nuevoRol)
      return
    }

    void ejecutarCambioRol(nuevoRol)
  }

  function actualizarCategoriasDetalle(asignadas: UsuarioDetalle['categorias']) {
    setDetalle((previo) => (previo ? { ...previo, categorias: asignadas } : previo))
  }

  if (idUsuario === null) {
    return (
      <section className={styles.page}>
        <Breadcrumb
          items={[
            { label: 'Usuarios', to: '/usuarios' },
            { label: 'Detalle de usuario' },
          ]}
        />
        <h1>Usuario inválido</h1>
        <div role="alert" className={styles.alertError}>
          El identificador de usuario no es válido.
        </div>
      </section>
    )
  }

  if (cargando) {
    return (
      <section className={styles.page}>
        <Breadcrumb
          items={[
            { label: 'Usuarios', to: '/usuarios' },
            { label: 'Detalle de usuario' },
          ]}
        />
        <h1>Cargando usuario</h1>
        <p role="status" aria-busy="true" className={styles.statusText}>
          Cargando usuario...
        </p>
      </section>
    )
  }

  if (!detalle || errorCarga) {
    return (
      <section className={styles.page}>
        <Breadcrumb
          items={[
            { label: 'Usuarios', to: '/usuarios' },
            { label: 'Detalle de usuario' },
          ]}
        />
        <h1>Error al cargar usuario</h1>
        <div className={styles.actions}>
          <div role="alert" className={styles.alertError}>
            {errorCarga ?? 'No se pudo cargar el usuario'}
          </div>
          <button
            type="button"
            className={styles.button}
            onClick={() => setReintento((valor) => valor + 1)}
          >
            Reintentar
          </button>
        </div>
      </section>
    )
  }

  const nombreCompleto =
    [detalle.nombre, detalle.apellido].filter(Boolean).join(' ') || 'Sin nombre'
  const rolesCambio = rolesParaCambio(detalle, actorRol)
  const cambios = formulario ? construirCambiosUsuario(detalle, formulario) : {}
  const hayCambios = Object.keys(cambios).length > 0
  const destacarCategorias = fueCreado && usaCategorias(detalle.rolVigente)
  const tituloAvisoCreacion = usaCategorias(detalle.rolVigente)
    ? `Usuario creado correctamente con el rol ${etiquetaRol(detalle.rolVigente)}. Asigná las categorías en la sección Categorías.`
    : `Usuario creado correctamente con el rol ${etiquetaRol(detalle.rolVigente ?? estadoCreacion?.rol)}.`

  return (
    <section className={styles.page}>
      <Breadcrumb
        items={[
          { label: 'Usuarios', to: '/usuarios' },
          { label: 'Detalle de usuario' },
        ]}
      />

      <div className={styles.pageHeader}>
        <div className={styles.headerText}>
          <h1>Detalle de usuario</h1>
          <p className={styles.identity}>
            {detalle.username ?? 'Sin username'} · {nombreCompleto}
          </p>
        </div>
        <div
          className={styles.badges}
          role="group"
          aria-label="Resumen del usuario"
        >
          <span className={styles.badgeGroup}>
            <span className={styles.badgeGroupLabel}>Rol vigente</span>
            <RolBadge rol={detalle.rolVigente} />
          </span>
          <EstadoBadge activo={detalle.activo} />
          <span className={styles.badge}>Alcance: {describirInstitucion(detalle)}</span>
        </div>
      </div>

      {fueCreado ? (
        <div role="status" className={styles.noticeSuccess}>
          {tituloAvisoCreacion}
        </div>
      ) : null}

      <section className={styles.section} aria-labelledby="datos-titulo">
        <h2 id="datos-titulo">Datos personales</h2>
        <dl className={styles.dataList}>
          <div className={styles.dataItem}>
            <dt>Username</dt>
            <dd className="font-mono">{detalle.username ?? 'Sin username'}</dd>
          </div>
          <div className={styles.dataItem}>
            <dt>Nombre y apellido</dt>
            <dd>{nombreCompleto}</dd>
          </div>
          <div className={styles.dataItem}>
            <dt>Email</dt>
            <dd>{detalle.email ?? 'Sin email'}</dd>
          </div>
          <div className={styles.dataItem}>
            <dt>Teléfono</dt>
            <dd>{detalle.telefono ?? 'Sin teléfono'}</dd>
          </div>
          <div className={styles.dataItem}>
            <dt>DNI</dt>
            <dd className="font-mono">{detalle.dni ?? 'Sin DNI'}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="editar-titulo">
        <h2 id="editar-titulo">Editar usuario</h2>

        {errorEdicion ? (
          <div role="alert" className={styles.alertError}>
            {errorEdicion}
          </div>
        ) : null}

        {okEdicion ? (
          <div role="status" className={styles.noticeSuccess}>
            {okEdicion}
          </div>
        ) : null}

        {formulario ? (
          <form
            className={styles.form}
            onSubmit={enviarEdicion}
            noValidate
            aria-busy={guardandoEdicion}
          >
            <fieldset className={styles.fieldset} disabled={guardandoEdicion}>
              <legend>Datos del usuario</legend>
              <div className={styles.grid}>
                <CampoFormulario
                  id="editar-username"
                  label="Username"
                  value={formulario.username}
                  onChange={(valor) => actualizarCampoEdicion('username', valor)}
                  error={erroresEdicion.username}
                  required
                  maxLength={LONGITUDES_MAXIMAS.username}
                  autoComplete="off"
                />
                <CampoFormulario
                  id="editar-email"
                  label="Email"
                  type="email"
                  value={formulario.email}
                  onChange={(valor) => actualizarCampoEdicion('email', valor)}
                  error={erroresEdicion.email}
                  required
                  maxLength={LONGITUDES_MAXIMAS.email}
                  autoComplete="off"
                  inputMode="email"
                />
                <CampoFormulario
                  id="editar-nombre"
                  label="Nombre"
                  value={formulario.nombre}
                  onChange={(valor) => actualizarCampoEdicion('nombre', valor)}
                  error={erroresEdicion.nombre}
                  required
                  maxLength={LONGITUDES_MAXIMAS.nombre}
                  autoComplete="off"
                />
                <CampoFormulario
                  id="editar-apellido"
                  label="Apellido"
                  value={formulario.apellido}
                  onChange={(valor) => actualizarCampoEdicion('apellido', valor)}
                  error={erroresEdicion.apellido}
                  required
                  maxLength={LONGITUDES_MAXIMAS.apellido}
                  autoComplete="off"
                />
                <CampoFormulario
                  id="editar-telefono"
                  label="Teléfono"
                  value={formulario.telefono}
                  onChange={(valor) => actualizarCampoEdicion('telefono', valor)}
                  error={erroresEdicion.telefono}
                  maxLength={LONGITUDES_MAXIMAS.telefono}
                  autoComplete="off"
                />
                <CampoFormulario
                  id="editar-dni"
                  label="DNI"
                  value={formulario.dni}
                  onChange={(valor) => actualizarCampoEdicion('dni', valor)}
                  error={erroresEdicion.dni}
                  maxLength={LONGITUDES_MAXIMAS.dni}
                  autoComplete="off"
                  inputMode="numeric"
                />
              </div>
              <div className={styles.checkboxField}>
                <input
                  id="editar-activo"
                  type="checkbox"
                  checked={formulario.activo}
                  onChange={(event) => actualizarCampoEdicion('activo', event.target.checked)}
                  disabled={guardandoEdicion}
                />
                <label htmlFor="editar-activo" className={styles.label}>
                  Usuario activo
                </label>
              </div>
            </fieldset>

            <div className={styles.actions}>
              <button
                type="submit"
                className={`${styles.button} ${styles.primaryButton}`}
                disabled={guardandoEdicion || !hayCambios}
              >
                {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        ) : null}
      </section>

      <section className={styles.section} aria-labelledby="cambiar-rol-titulo">
        <h2 id="cambiar-rol-titulo">Cambiar rol</h2>

        {errorRol ? (
          <div role="alert" className={styles.alertError}>
            {errorRol}
          </div>
        ) : null}

        {okRol ? (
          <div role="status" className={styles.noticeSuccess}>
            {okRol}
          </div>
        ) : null}

        {rolesCambio.length === 0 ? (
          <p className={styles.hint}>
            No hay roles disponibles para cambiar para este usuario.
          </p>
        ) : (
          <form className={styles.form} onSubmit={enviarCambioRol}>
            <SelectCampo
              id="cambiar-rol"
              label="Nuevo rol"
              value={nuevoRol}
              onChange={(valor) => {
                setNuevoRol(valor as Role | '')
                setConfirmacionRol(null)
                setErrorRol(null)
                setOkRol(null)
              }}
              placeholder="Seleccionar rol"
              options={rolesCambio.map((rol) => ({ value: rol, label: etiquetaRol(rol) }))}
              disabled={guardandoRol}
            />

            {confirmacionRol ? (
              <div
                className={styles.confirmInline}
                role="group"
                aria-label="Confirmar cambio de rol"
              >
                <p>
                  El rol {etiquetaRol(confirmacionRol)} no usa categorías. Se quitarán{' '}
                  {detalle.categorias.length} categoría(s) asignada(s) al usuario. ¿Confirmás el
                  cambio?
                </p>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.primaryButton}`}
                    onClick={() => void ejecutarCambioRol(confirmacionRol)}
                    disabled={guardandoRol}
                  >
                    {guardandoRol ? 'Cambiando...' : 'Confirmar cambio'}
                  </button>
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() => setConfirmacionRol(null)}
                    disabled={guardandoRol}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.actions}>
                <button
                  type="submit"
                  className={`${styles.button} ${styles.primaryButton}`}
                  disabled={guardandoRol || nuevoRol === ''}
                >
                  {guardandoRol ? 'Cambiando...' : 'Cambiar rol'}
                </button>
              </div>
            )}
          </form>
        )}
      </section>

      <section className={styles.section} aria-labelledby="historial-titulo">
        <h2 id="historial-titulo">Historial de roles</h2>
        <HistorialRoles historial={detalle.historialRoles} />
      </section>

      <SeccionCategorias
        idUsuario={detalle.idUsuario}
        rolVigente={detalle.rolVigente}
        refreshToken={refreshCategorias}
        destacada={destacarCategorias}
        onAsignadasActualizadas={actualizarCategoriasDetalle}
      />
    </section>
  )
}
