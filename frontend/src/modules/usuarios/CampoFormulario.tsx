import { ChevronDown } from 'lucide-react'
import styles from './usuarios.module.css'

type TipoInput = 'text' | 'email' | 'password' | 'search'

type CampoFormularioProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: TipoInput
  error?: string
  hint?: string
  required?: boolean
  maxLength?: number
  autoComplete?: string
  inputMode?: 'text' | 'numeric' | 'email'
  placeholder?: string
  disabled?: boolean
  name?: string
}

export function CampoFormulario({
  id,
  label,
  value,
  onChange,
  type = 'text',
  error,
  hint,
  required = false,
  maxLength,
  autoComplete,
  inputMode,
  placeholder,
  disabled = false,
  name,
}: CampoFormularioProps) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        name={name ?? id}
        className={styles.input}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        maxLength={maxLength}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
      />
      {hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.errorText}>
          {error}
        </p>
      ) : null}
    </div>
  )
}

type OpcionSelect = {
  value: string
  label: string
}

type SelectCampoProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly OpcionSelect[]
  placeholder?: string
  error?: string
  hint?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

export function SelectCampo({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  hint,
  required = false,
  disabled = false,
  className,
}: SelectCampoProps) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.selectWrap}>
        <select
          id={id}
          name={id}
          className={styles.select}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy || undefined}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className={styles.selectChevron} size={16} aria-hidden="true" />
      </div>
      {hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.errorText}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
