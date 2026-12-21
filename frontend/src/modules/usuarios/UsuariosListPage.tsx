import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Role } from '../../core/models/role.ts'
import { FiltrosUsuarios, FILTROS_INICIALES, type FiltrosFormulario } from './FiltrosUsuarios.tsx'
import type { UsuarioFiltros, UsuarioResumen } from './types.ts'
import { fetchUsuarios } from './usuariosApi.ts'
import { describeScope, mensajeError } from './usuariosUtils.ts'
import styles from './usuarios.module.css'

type EstadoLista =
  | { status: 'loading' }
  | { status: 'ready'; usuarios: UsuarioResumen[] }
  | { status: 'error'; message: string }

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

export function UsuariosListPage() {
  const navigate = useNavigate()
  const [borrador, setBorrador] = useState<FiltrosFormulario>({ ...FILTROS_INICIALES })
  const [aplicados, setAplicados] = useState<FiltrosFormulario>({ ...FILTROS_INICIALES })
  const [reintento, setReintento] = useState(0)
  const [estado, setEstado] = useState<EstadoLista>({ status: 'loading' })

  useEffect(() => {
    let activo = true
    setEstado({ status: 'loading' })

    fetchUsuarios(filtrosApi(aplicados))
      .then((usuarios) => {
        if (activo) {
          setEstado({ status: 'ready', usuarios })
        }
      })
      .catch((error: unknown) => {
        if (activo) {
          setEstado({
            status: 'error',
            message: mensajeError(error, 'No se pudieron cargar los usuarios'),
          })
        }
      })

    return () => {
      activo = false
    }
  }, [aplicados, reintento])

  const filtrar = useCallback(() => {
    setAplicados({ ...borrador })
  }, [borrador])

  const limpiar = useCallback(() => {
    setBorrador({ ...FILTROS_INICIALES })
    setAplicados({ ...FILTROS_INICIALES })
    setReintento((valor) => valor + 1)
  }, [])

  const hayFiltros = Boolean(aplicados.rol || aplicados.activo || aplicados.q.trim())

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
        valores={borrador}
        onChange={setBorrador}
        onFiltrar={filtrar}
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

      {estado.status === 'ready' && estado.usuarios.length === 0 ? (
        <p className={styles.emptyState}>
          {hayFiltros
            ? 'No hay usuarios que coincidan con los filtros seleccionados.'
            : 'Todavía no hay usuarios registrados.'}
        </p>
      ) : null}

      {estado.status === 'ready' && estado.usuarios.length > 0 ? (
        <div
          className={styles.tableWrap}
          role="region"
          aria-label="Listado de usuarios"
          tabIndex={0}
        >
          <table className={styles.table}>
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
      ) : null}
    </section>
  )
}
