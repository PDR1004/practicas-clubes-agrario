type ModulePlaceholderProps = {
  title: string
}

/**
 * Marcador de las secciones que todavia no tienen HU implementada.
 * Cada modulo real reemplaza este componente en Bloque 1.
 */
export function ModulePlaceholder({ title }: ModulePlaceholderProps) {
  return (
    <section>
      <h1>{title}</h1>
      <p>Modulo en construccion.</p>
    </section>
  )
}
