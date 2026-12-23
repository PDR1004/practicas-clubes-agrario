import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCurrentUser } from '../../core/auth/CurrentUserGate.tsx'
import { Breadcrumb } from '../../core/layout/Breadcrumb.tsx'
import { CampoFormulario, SelectCampo } from './CampoFormulario.tsx'
import type { Role } from '../../core/models/role.ts'
import type { CrearUsuarioPayload } from './types.ts'
import { crearUsuario } from './usuariosApi.ts'
import {
  LONGITUDES_MAXIMAS,
  etiquetaRol,
  mensajeError,
  parsePositiveInt,
  rolesParaAlta,
  validarDatosBasicos,
} from './usuariosUtils.ts'
import styles from './usuarios.module.css'

type FormularioAlta = {
  username: string
  email: string
  nombre: string
  apellido: string
  telefono: string
  dni: string
  passwordInicial: string
  rol: Role | ''
  idClub: string
  idLiga: string
}

const FORMULARIO_INICIAL: FormularioAlta = {
  username: '',
  email: '',
  nombre: '',
  apellido: '',
  telefono: '',
  dni: '',
  passwordInicial: '',
  rol: '',
  idClub: '',
  idLiga: '',
}

export function CrearUsuarioPage() {
  const navigate = useNavigate()
  const usuarioActual = useCurrentUser()
  const esAdminClub = usuarioActual.rol === 'ADMIN_CLUB'
  const rolesDisponibles = rolesParaAlta(usuarioActual.rol)

  const [formulario, setFormulario] = useState<FormularioAlta>({ ...FORMULARIO_INICIAL })
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorApi, setErrorApi] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function actualizar<K extends keyof FormularioAlta>(campo: K, valor: FormularioAlta[K]) {
    setFormulario((previo) => ({ ...previo, [campo]: valor }))
    setErrores((previos) => {
      if (!(campo in previos)) {
        return previos
      }
      const siguientes = { ...previos }
      delete siguientes[campo as string]
      return siguientes
    })
    setErrorApi(null)
  }

  function validar(): Record<string, string> {
    const validacion: Record<string, string> = {
      ...validarDatosBasicos(formulario),
    }

    if (!formulario.passwordInicial.trim() || formulario.passwordInicial.length < 8) {
      validacion.passwordInicial =
        'La contraseña inicial debe tener al menos 8 caracteres.'
    }

    if (!formulario.rol) {
      validacion.rol = 'El rol es obligatorio.'
    } else if (!rolesDisponibles.includes(formulario.rol)) {
      validacion.rol = 'El rol seleccionado no está permitido.'
    }

    if (!esAdminClub && formulario.rol) {
      if (formulario.rol === 'SUPERADMIN') {
        if (parsePositiveInt(formulario.idLiga) === null) {
          validacion.idLiga = 'Ingresá un ID de liga entero positivo.'
        }
      } else if (parsePositiveInt(formulario.idClub) === null) {
        validacion.idClub = 'Ingresá un ID de club entero positivo.'
      }
    }

    return validacion
  }

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (enviando) {
      return
    }

    const validacion = validar()
    if (Object.keys(validacion).length > 0) {
      setErrores(validacion)
      setErrorApi(null)
      return
    }

    if (!formulario.rol) {
      return
    }

    const rolSeleccionado: Role = formulario.rol
    const payload: CrearUsuarioPayload = {
      username: formulario.username.trim(),
      email: formulario.email.trim(),
      nombre: formulario.nombre.trim(),
      apellido: formulario.apellido.trim(),
      passwordInicial: formulario.passwordInicial,
      rol: rolSeleccionado,
    }

    const telefono = formulario.telefono.trim()
    if (telefono) {
      payload.telefono = telefono
    }

    const dni = formulario.dni.trim()
    if (dni) {
      payload.dni = dni
    }

    if (!esAdminClub) {
      if (rolSeleccionado === 'SUPERADMIN') {
        const idLiga = parsePositiveInt(formulario.idLiga)
        if (idLiga !== null) {
          payload.idLiga = idLiga
        }
      } else {
        const idClub = parsePositiveInt(formulario.idClub)
        if (idClub !== null) {
          payload.idClub = idClub
        }
      }
    }

    setErrores({})
    setErrorApi(null)
    setEnviando(true)

    try {
      const creado = await crearUsuario(payload)
      setFormulario((previo) => ({ ...previo, passwordInicial: '' }))
      navigate(`/usuarios/${creado.idUsuario}`, {
        state: {
          creado: true,
          rol: creado.rolVigente ?? rolSeleccionado,
        },
      })
    } catch (error: unknown) {
      setErrorApi(mensajeError(error, 'No se pudo crear el usuario'))
      setEnviando(false)
    }
  }

  const hayErroresDeValidacion = Object.keys(errores).length > 0
  const mostrarAlcance = !esAdminClub && formulario.rol !== ''

  return (
    <section className={styles.page}>
      <Breadcrumb
        items={[
          { label: 'Usuarios', to: '/usuarios' },
          { label: 'Nuevo usuario' },
        ]}
      />

      <div className={styles.headerText}>
        <h1>Nuevo usuario</h1>
        <p className={styles.hint}>
          Completá los datos para crear el usuario. La contraseña inicial no se muestra luego del
          alta.
        </p>
      </div>

      {hayErroresDeValidacion ? (
        <div role="alert" className={styles.alertError}>
          Revisá los campos marcados para continuar.
        </div>
      ) : null}

      {errorApi ? (
        <div role="alert" className={styles.alertError}>
          {errorApi}
        </div>
      ) : null}

      <form className={styles.form} onSubmit={enviar} noValidate aria-busy={enviando}>
        <fieldset className={styles.fieldset}>
          <legend>Datos de identidad</legend>
          <div className={styles.grid}>
            <CampoFormulario
              id="alta-username"
              label="Username"
              value={formulario.username}
              onChange={(valor) => actualizar('username', valor)}
              error={errores.username}
              required
              maxLength={LONGITUDES_MAXIMAS.username}
              autoComplete="off"
              disabled={enviando}
            />
            <CampoFormulario
              id="alta-email"
              label="Email"
              type="email"
              value={formulario.email}
              onChange={(valor) => actualizar('email', valor)}
              error={errores.email}
              required
              maxLength={LONGITUDES_MAXIMAS.email}
              autoComplete="off"
              inputMode="email"
              disabled={enviando}
            />
            <CampoFormulario
              id="alta-nombre"
              label="Nombre"
              value={formulario.nombre}
              onChange={(valor) => actualizar('nombre', valor)}
              error={errores.nombre}
              required
              maxLength={LONGITUDES_MAXIMAS.nombre}
              autoComplete="off"
              disabled={enviando}
            />
            <CampoFormulario
              id="alta-apellido"
              label="Apellido"
              value={formulario.apellido}
              onChange={(valor) => actualizar('apellido', valor)}
              error={errores.apellido}
              required
              maxLength={LONGITUDES_MAXIMAS.apellido}
              autoComplete="off"
              disabled={enviando}
            />
            <CampoFormulario
              id="alta-telefono"
              label="Teléfono (opcional)"
              value={formulario.telefono}
              onChange={(valor) => actualizar('telefono', valor)}
              error={errores.telefono}
              maxLength={LONGITUDES_MAXIMAS.telefono}
              autoComplete="off"
              inputMode="text"
              disabled={enviando}
            />
            <CampoFormulario
              id="alta-dni"
              label="DNI (opcional)"
              value={formulario.dni}
              onChange={(valor) => actualizar('dni', valor)}
              error={errores.dni}
              maxLength={LONGITUDES_MAXIMAS.dni}
              autoComplete="off"
              inputMode="numeric"
              disabled={enviando}
            />
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>Acceso y rol</legend>
          <div className={styles.grid}>
            <CampoFormulario
              id="alta-password"
              label="Contraseña inicial"
              type="password"
              value={formulario.passwordInicial}
              onChange={(valor) => actualizar('passwordInicial', valor)}
              error={errores.passwordInicial}
              hint="Mínimo 8 caracteres."
              required
              autoComplete="new-password"
              disabled={enviando}
            />
            <SelectCampo
              id="alta-rol"
              label="Rol"
              value={formulario.rol}
              onChange={(valor) => actualizar('rol', valor as Role | '')}
              error={errores.rol}
              placeholder="Seleccionar rol"
              options={rolesDisponibles.map((rol) => ({ value: rol, label: etiquetaRol(rol) }))}
              required
              disabled={enviando}
            />
          </div>
        </fieldset>

        {mostrarAlcance ? (
          <fieldset className={styles.fieldset}>
            <legend>Alcance</legend>
            {formulario.rol === 'SUPERADMIN' ? (
              <CampoFormulario
                id="alta-id-liga"
                label="ID de liga"
                value={formulario.idLiga}
                onChange={(valor) => actualizar('idLiga', valor)}
                error={errores.idLiga}
                hint="El rol Superadmin requiere alcance de liga."
                required
                inputMode="numeric"
                autoComplete="off"
                disabled={enviando}
              />
            ) : (
              <CampoFormulario
                id="alta-id-club"
                label="ID de club"
                value={formulario.idClub}
                onChange={(valor) => actualizar('idClub', valor)}
                error={errores.idClub}
                hint="Los roles de club requieren alcance de club."
                required
                inputMode="numeric"
                autoComplete="off"
                disabled={enviando}
              />
            )}
          </fieldset>
        ) : null}

        <div className={`${styles.actions} ${styles.formActions}`}>
          <button
            type="submit"
            className={`${styles.button} ${styles.primaryButton}`}
            disabled={enviando}
          >
            {enviando ? 'Creando usuario...' : 'Crear usuario'}
          </button>
          <Link to="/usuarios" className={`${styles.button} ${styles.secondaryButton}`}>
            Cancelar
          </Link>
        </div>
      </form>
    </section>
  )
}
