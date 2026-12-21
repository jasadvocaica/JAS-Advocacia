/**
 * Junta tarefas repetidas do mesmo processo (por exemplo, várias "Triar publicação DJEN"
 * do mesmo número) em uma linha só, com a contagem, para o Início não repetir o mesmo
 * processo várias vezes. A linha abre a primeira tarefa do grupo.
 */
export interface TarefaAgrupavel {
  id: string;
  titulo: string;
  processo?: { numero_cnj?: string | null } | { numero_cnj?: string | null }[] | null;
}

export interface GrupoTarefas<T extends TarefaAgrupavel> {
  chave: string;
  primeira: T;
  itens: T[];
  /** Título sem o número do processo no fim, para a linha agrupada. */
  tituloBase: string;
}

const umSo = <V,>(v: V | V[] | null | undefined): V | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

export function tituloSemNumero(titulo: string): string {
  return titulo.replace(/\s*[—–-]\s*[\d.\-/]{10,}\s*$/, "").trim();
}

export function agruparTarefasPorProcesso<T extends TarefaAgrupavel>(tarefas: T[]): GrupoTarefas<T>[] {
  const grupos = new Map<string, GrupoTarefas<T>>();
  for (const t of tarefas) {
    const numero = (umSo(t.processo)?.numero_cnj ?? "").replace(/\D/g, "");
    const base = tituloSemNumero(t.titulo);
    // Sem processo ligado, cada tarefa fica na sua própria linha.
    const chave = numero ? `${base.toLowerCase()}|${numero}` : `id:${t.id}`;
    const atual = grupos.get(chave);
    if (atual) atual.itens.push(t);
    else grupos.set(chave, { chave, primeira: t, itens: [t], tituloBase: base || t.titulo });
  }
  return Array.from(grupos.values());
}
