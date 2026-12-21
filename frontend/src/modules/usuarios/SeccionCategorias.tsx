import { useEffect, useRef, useState } from 'react'
import type { CategoriaAsignada, CategoriasUsuario } from './types.ts'
import { asignarCategoriasUsuario, fetchCategoriasUsuario } from './usuariosApi.ts'
import {
  construirOpcionesCategorias,
  describirCategoria,
  etiquetaRol,
  mensajeError,
  usaCategorias,
} from './usuariosUtils.ts'
import styles from './usuarios.module.css'

type SeccionCategoriasProps = {
  idUsuario: number
  rolVigente: string | null
  refreshToken: number
  destacada: boolean
  onAsignadasActualizadas: (asignadas: CategoriaAsignada[]) => void
}

export function SeccionCategorias({
  idUsuario,
  rolVigente,
  refreshToken,
  destacada,
  onAsignadasActualizadas,
}: SeccionCategoriasProps) {
  const puedeEditar = usaCategorias(rolVigente)
  const debeCargar = puedeEditar || refreshToken > 0

  const [data, setData] = useState<CategoriasUsuario | null>(null)
  const [cargando, setCargando] = useState(puedeEditar)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [reintento, setReintento] = useState(0)
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set())
  const [guardando, setGuardando] = useState(false)
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null)
  const [okGuardado, setOkGuardado] = useState<string | null>(null)

  const onAsignadasRef = useRef(onAsignadasActualizadas)
  useEffect(() => {
    onAsignadasRef.current = onAsignadasActualizadas
  })

  useEffect(() => {
    if (!debeCargar) {
      return
    }

    let activo = true
    setCargando(true)
    setErrorCarga(null)
    setErrorGuardado(null)
    setOkGuardado(null)

    fetchCategoriasUsuario(idUsuario)
      .then((respuesta) => {
        if (!activo) {
          return
        }
        setData(respuesta)
        setSeleccion(new Set(respuesta.asignadas.map((item) => item.idClubTemporadaCategoria)))
        setCargando(false)
        onAsignadasRef.current(respuesta.asignadas)
      })
      .catch((error: unknown) => {
        if (!activo) {
          return
        }
        setErrorCarga(mensajeError(error, 'No se pudieron cargar las categorías'))
        setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [idUsuario, debeCargar, refreshToken, reintento])

  function alternarCategoria(id: number) {
    setSeleccion((previa) => {
      const siguiente = new Set(previa)
      if (siguiente.has(id)) {
        siguiente.delete(id)
      } else {
        siguiente.add(id)
      }
      return siguiente
    })
    setErrorGuardado(null)
    setOkGuardado(null)
  }

  async function guardarCategorias(ids: number[]) {
    if (guardando) {
      return
    }
    setGuardando(true)
    setErrorGuardado(null)
    setOkGuardado(null)

    try {
      const respuesta = await asignarCategoriasUsuario(idUsuario, ids)
      setData(respuesta)
      setSeleccion(new Set(respuesta.asignadas.map((item) => item.idClubTemporadaCategoria)))
      onAsignadasRef.current(respuesta.asignadas)
      setOkGuardado('Categorías actualizadas correctamente.')
    } catch (error: unknown) {
      setErrorGuardado(mensajeError(error, 'No se pudieron guardar las categorías'))
    } finally {
      setGuardando(false)
    }
  }

  const opciones = data ? construirOpcionesCategorias(data) : []

  function guardarSeleccion() {
    const ids = opciones
      .filter((opcion) => seleccion.has(opcion.idClubTemporadaCategoria))
      .map((opcion) => opcion.idClubTemporadaCategoria)
    void guardarCategorias(ids)
  }

  return (
    <section
      id="seccion-categorias"
      className={`${styles.section} ${destacada ? styles.sectionHighlighted : ''}`}
      aria-labelledby="categorias-titulo"
    >
      <h2 id="categorias-titulo">Categorías</h2>

      {destacada ? (
        <p className={styles.hint}>
          Asigná las categorías habilitadas para completar el alta de este usuario.
        </p>
      ) : null}

      {!puedeEditar ? (
        <p className={styles.blocked}>
          El rol vigente {rolVigente ? etiquetaRol(rolVigente) : 'sin rol'} no admite asignación de
          categorías. Solo los roles {etiquetaRol('DELEGADO')} y {etiquetaRol('ENTRENADOR')} pueden
          tener categorías asignadas.
        </p>
      ) : null}

      {puedeEditar && cargando ? (
        <p role="status" aria-busy="true" className={styles.statusText}>
          Cargando categorías...
        </p>
      ) : null}

      {puedeEditar && !cargando && errorCarga ? (
        <div className={styles.actions}>
          <div role="alert" className={styles.alertError}>
            {errorCarga}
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

      {puedeEditar && !cargando && !errorCarga && data ? (
        <>
          <div className={styles.subsection}>
            <h3>Asignadas actualmente</h3>
            {data.asignadas.length === 0 ? (
              <p className={styles.hint}>Sin categorías asignadas.</p>
            ) : (
              <ul className={styles.categoryList}>
                {data.asignadas.map((asignada) => (
                  <li key={asignada.idClubTemporadaCategoria}>
                    {describirCategoria({ ...asignada })}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <fieldset className={styles.fieldset} disabled={guardando}>
            <legend>Categorías habilitadas</legend>
            {opciones.length === 0 ? (
              <p className={styles.hint}>No hay categorías disponibles para asignar.</p>
            ) : (
              <div className={styles.checkboxGrid}>
                {opciones.map((opcion) => (
                  <label key={opcion.idClubTemporadaCategoria} className={styles.checkboxOption}>
                    <input
                      type="checkbox"
                      checked={seleccion.has(opcion.idClubTemporadaCategoria)}
                      onChange={() => alternarCategoria(opcion.idClubTemporadaCategoria)}
                      disabled={guardando}
                    />
                    <span>{describirCategoria(opcion)}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {errorGuardado ? (
            <div role="alert" className={styles.alertError}>
              {errorGuardado}
            </div>
          ) : null}

          {okGuardado ? (
            <div role="status" className={styles.noticeSuccess}>
              {okGuardado}
            </div>
          ) : null}

          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.button} ${styles.primaryButton}`}
              onClick={guardarSeleccion}
              disabled={guardando}
            >
              {guardando ? 'Guardando...' : 'Guardar categorías'}
            </button>
          </div>
        </>
      ) : null}
    </section>
  )
}
