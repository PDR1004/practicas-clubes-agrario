import { Search } from 'lucide-react'
import { CANONICAL_ROLES, type Role } from '../../core/models/role.ts'
import { SelectCampo } from './CampoFormulario.tsx'
import { etiquetaRol } from './usuariosUtils.ts'
import styles from './usuarios.module.css'

export type FiltrosFormulario = {
  rol: Role | ''
  activo: '' | 'true' | 'false'
  q: string
}

export const FILTROS_INICIALES: FiltrosFormulario = {
  rol: '',
  activo: '',
  q: '',
}

type FiltrosUsuariosProps = {
  valores: FiltrosFormulario
  onCambiarTexto: (q: string) => void
  onCambiarFiltro: (cambio: Partial<Pick<FiltrosFormulario, 'rol' | 'activo'>>) => void
  onLimpiar: () => void
}

export function FiltrosUsuarios({
  valores,
  onCambiarTexto,
  onCambiarFiltro,
  onLimpiar,
}: FiltrosUsuariosProps) {
  const hayCriterios = Boolean(valores.rol || valores.activo || valores.q)

  return (
    <div className={styles.filtersPanel}>
      <div className={styles.searchField}>
        <Search className={styles.searchIcon} size={18} aria-hidden="true" />
        <label htmlFor="filtro-q" className={styles.srOnly}>
          Buscar
        </label>
        <input
          id="filtro-q"
          name="filtro-q"
          className={`${styles.input} ${styles.searchInput}`}
          type="search"
          value={valores.q}
          onChange={(event) => onCambiarTexto(event.target.value)}
          placeholder="Buscar por username, nombre o email..."
          autoComplete="off"
        />
      </div>

      <div className={styles.filtersControls}>
        <SelectCampo
          id="filtro-rol"
          label="Rol"
          value={valores.rol}
          onChange={(value) => onCambiarFiltro({ rol: value as Role | '' })}
          placeholder="Todos"
          options={CANONICAL_ROLES.map((rol) => ({ value: rol, label: etiquetaRol(rol) }))}
          className={styles.filterSelect}
        />

        <SelectCampo
          id="filtro-estado"
          label="Estado"
          value={valores.activo}
          onChange={(value) => onCambiarFiltro({ activo: value as '' | 'true' | 'false' })}
          placeholder="Todos"
          options={[
            { value: 'true', label: 'Activo' },
            { value: 'false', label: 'Inactivo' },
          ]}
          className={styles.filterSelect}
        />

        {hayCriterios ? (
          <button type="button" className={styles.clearFilters} onClick={onLimpiar}>
            Limpiar filtros
          </button>
        ) : null}
      </div>
    </div>
  )
}
