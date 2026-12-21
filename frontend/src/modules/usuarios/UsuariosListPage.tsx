import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Role } from '../../core/models/role.ts'
import { FiltrosUsuarios, FILTROS_INICIALES, type FiltrosFormulario } from './FiltrosUsuarios.tsx'
import type { UsuarioFiltros, UsuarioResumen } from './types.ts'
import { fetchUsuarios } from './usuariosApi.ts'
import { describeScope, mensajeError } from './usuariosUtils.ts'
import styles from './usuarios.module.css'

const DEBOUNCE_BUSQUEDA_MS = 350

type EstadoLista =
  | { status: 'loading' }
  | {
      status: 'ready'
      usuarios: UsuarioResumen[]
      actualizando: boolean
      filtrado: boolean
    }
  | { status: 'error'; message: string }

function normalizarFiltros(valores: FiltrosFormulario): FiltrosFormulario {
  return {
    rol: valores.rol,
    activo: valores.activo,
    q: valores.q.trim(),
  }
}

function mismoFiltros(a: FiltrosFormulario, b: FiltrosFormulario): boolean {
  return a.rol === b.rol && a.activo === b.activo && a.q === b.q
}

function tieneFiltros(valores: FiltrosFormulario): boolean {
  return Boolean(valores.rol || valores.activo || valores.q)
}

function filtrosApi(valores: FiltrosFormulario): UsuarioFiltros {
  const filtros: UsuarioFiltros = {}
  if (valores.rol) {
    filtros.rol = valores.rol as Role
  }
  if (valores.activo === 'true') {
    filtros.activo = true
  } else if (valores.activo === 'false') {
    filtros.activo = false
  }
  const q = valores.q.trim()
  if (q) {
    filtros.q = q
  }
  return filtros
}

function textoContador(
  mostrados: number,
  filtrado: boolean,
  totalSinFiltros: number | null,
): string {
  if (!filtrado) {
    return `${mostrados} ${mostrados === 1 ? 'usuario' : 'usuarios'}`
  }
  if (totalSinFiltros !== null) {
    const etiqueta = totalSinFiltros === 1 ? 'usuario' : 'usuarios'
    return `${mostrados} de ${totalSinFiltros} ${etiqueta}`
  }
  return `${mostrados} ${mostrados === 1 ? 'usuario encontrado' : 'usuarios encontrados'}`
}

export function UsuariosListPage() {
  const navigate = useNavigate()
  const [valores, setValores] = useState<FiltrosFormulario>({ ...FILTROS_INICIALES })
  const [aplicados, setAplicados] = useState<FiltrosFormulario>({ ...FILTROS_INICIALES })
  const [reintento, setReintento] = useState(0)
  const [estado, setEstado] = useState<EstadoLista>({ status: 'loading' })
  const [totalSinFiltros, setTotalSinFiltros] = useState<number | null>(null)
  const valoresRef = useRef<FiltrosFormulario>({ ...FILTROS_INICIALES })
  const debounceRef = useRef<number | null>(null)

  const cancelarDebounce = useCallback(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
  }, [])

  const actualizarValores = useCallback((nuevos: FiltrosFormulario) => {
    valoresRef.current = nuevos
    setValores(nuevos)
  }, [])

  const cambiarTexto = useCallback(
    (q: string) => {
      actualizarValores({ ...valoresRef.current, q })
    },
    [actualizarValores],
  )

  const cambiarFiltro = useCallback(
    (cambio: Partial<Pick<FiltrosFormulario, 'rol' | 'activo'>>) => {
      cancelarDebounce()
      const nuevosValores = { ...valoresRef.current, ...cambio }
      actualizarValores(nuevosValores)
      const nuevosAplicados = normalizarFiltros(nuevosValores)
      setAplicados((previos) =>
        mismoFiltros(previos, nuevosAplicados) ? previos : nuevosAplicados,
      )
    },
    [actualizarValores, cancelarDebounce],
  )

  const limpiar = useCallback(() => {
    cancelarDebounce()
    const inicial = { ...FILTROS_INICIALES }
    actualizarValores(inicial)
    setAplicados((previos) => (mismoFiltros(previos, inicial) ? previos : inicial))
  }, [actualizarValores, cancelarDebounce])

  useEffect(() => {
    const q = valores.q.trim()
    if (q === aplicados.q) {
      return
    }

    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null
      setAplicados({ rol: valores.rol, activo: valores.activo, q })
    }, DEBOUNCE_BUSQUEDA_MS)

    return cancelarDebounce
  }, [valores, aplicados.q, cancelarDebounce])

  useEffect(() => {
    let activo = true
    const filtros = {
      rol: aplicados.rol,
      activo: aplicados.activo,
      q: aplicados.q,
    }
    const filtrado = tieneFiltros(filtros)

    setEstado((previo) =>
      previo.status === 'ready'
        ? { ...previo, actualizando: true }
        : { status: 'loading' },
    )

    fetchUsuarios(filtrosApi(filtros))
      .then((usuarios) => {
        if (!activo) {
          return
        }
        if (!filtrado) {
          setTotalSinFiltros(usuarios.length)
        }
        setEstado({ status: 'ready', usuarios, actualizando: false, filtrado })
      })
      .catch((error: unknown) => {
        if (!activo) {
          return
        }
        setEstado({
          status: 'error',
          message: mensajeError(error, 'No se pudieron cargar los usuarios'),
        })
      })

    return () => {
      activo = false
    }
  }, [aplicados.rol, aplicados.activo, aplicados.q, reintento])

  return (
    <section className={styles.page}>
      <div className={styles.pageHeader}>
        <h1>Usuarios</h1>
        <button
          type="button"
          className={`${styles.button} ${styles.primaryButton}`}
          onClick={() => navigate('/usuarios/nuevo')}
        >
          Nuevo usuario
        </button>
      </div>

      <FiltrosUsuarios
        valores={valores}
        onCambiarTexto={cambiarTexto}
        onCambiarFiltro={cambiarFiltro}
        onLimpiar={limpiar}
      />

      {estado.status === 'loading' ? (
        <p role="status" aria-busy="true" className={styles.statusText}>
          Cargando usuarios...
        </p>
      ) : null}

      {estado.status === 'error' ? (
        <div className={styles.actions}>
          <div role="alert" className={styles.alertError}>
            {estado.message}
          </div>
          <button
            type="button"
            className={styles.button}
            onClick={() => setReintento((valor) => valor + 1)}
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {estado.status === 'ready' ? (
        <div className={styles.results}>
          <div className={styles.resultsHeader}>
            <p className={styles.resultCount}>
              {textoContador(estado.usuarios.length, estado.filtrado, totalSinFiltros)}
            </p>
            {estado.actualizando ? (
              <p role="status" className={styles.updatingText}>
                Actualizando usuarios...
              </p>
            ) : null}
          </div>

          {estado.usuarios.length === 0 ? (
            <p className={styles.emptyState}>
              {estado.filtrado
                ? 'No hay usuarios que coincidan con los filtros seleccionados.'
                : 'Todavía no hay usuarios registrados.'}
            </p>
          ) : (
            <div
              className={styles.tableWrap}
              role="region"
              aria-label="Listado de usuarios"
              aria-busy={estado.actualizando ? 'true' : undefined}
              tabIndex={0}
            >
              <table
                className={styles.table}
                aria-busy={estado.actualizando ? 'true' : undefined}
              >
                <caption className={styles.srOnly}>Usuarios registrados</caption>
                <thead>
                  <tr>
                    <th scope="col">Username</th>
                    <th scope="col">Nombre y apellido</th>
                    <th scope="col">Email</th>
                    <th scope="col">Rol vigente</th>
                    <th scope="col">Alcance</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {estado.usuarios.map((usuario) => {
                    const nombreCompleto =
                      [usuario.nombre, usuario.apellido].filter(Boolean).join(' ') || '—'
                    return (
                      <tr key={usuario.idUsuario}>
                        <td>{usuario.username ?? '—'}</td>
                        <td>{nombreCompleto}</td>
                        <td>{usuario.email ?? '—'}</td>
                        <td>{usuario.rolVigente ?? 'Sin rol vigente'}</td>
                        <td>{describeScope(usuario.idLiga, usuario.idClub)}</td>
                        <td>
                          <span
                            className={`${styles.badge} ${
                              usuario.activo ? styles.badgeAccent : styles.badgeMuted
                            }`}
                          >
                            {usuario.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td>
                          <Link to={`/usuarios/${usuario.idUsuario}`}>Ver detalle</Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
