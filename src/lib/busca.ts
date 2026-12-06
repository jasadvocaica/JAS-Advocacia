/** Remove caracteres que têm significado na sintaxe de filtros do PostgREST (`,` `(` `)` `*` `%`). */
export function termoSeguro(q: string): string {
  return q.replace(/[,()*%\\]/g, " ").replace(/\s+/g, " ").trim();
}
