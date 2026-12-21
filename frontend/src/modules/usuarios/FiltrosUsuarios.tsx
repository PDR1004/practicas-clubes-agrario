import { CANONICAL_ROLES, type Role } from '../../core/models/role.ts'
import { CampoFormulario, SelectCampo } from './CampoFormulario.tsx'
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
  onChange: (valores: FiltrosFormulario) => void
  onFiltrar: () => void
  onLimpiar: () => void
}

export function FiltrosUsuarios({
  valores,
  onChange,
  onFiltrar,
  onLimpiar,
}: FiltrosUsuariosProps) {
  return (
    <form
      className={styles.filters}
      aria-label="Filtros de usuarios"
      onSubmit={(event) => {
        event.preventDefault()
        onFiltrar()
      }}
    >
      <SelectCampo
        id="filtro-rol"
        label="Rol"
        value={valores.rol}
        onChange={(value) => onChange({ ...valores, rol: value as Role | '' })}
        placeholder="Todos"
        options={CANONICAL_ROLES.map((rol) => ({ value: rol, label: rol }))}
      />

      <SelectCampo
        id="filtro-estado"
        label="Estado"
        value={valores.activo}
        onChange={(value) =>
          onChange({ ...valores, activo: value as '' | 'true' | 'false' })
        }
        placeholder="Todos"
        options={[
          { value: 'true', label: 'Activos' },
          { value: 'false', label: 'Inactivos' },
        ]}
      />

      <CampoFormulario
        id="filtro-q"
        label="Buscar"
        type="search"
        value={valores.q}
        onChange={(value) => onChange({ ...valores, q: value })}
        placeholder="Username, email, nombre o apellido"
      />

      <div className={styles.filterActions}>
        <button type="submit" className={`${styles.button} ${styles.primaryButton}`}>
          Filtrar
        </button>
        <button type="button" className={styles.button} onClick={onLimpiar}>
          Limpiar
        </button>
      </div>
    </form>
  )
}
