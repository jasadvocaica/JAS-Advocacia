/**
 * Importações que ficaram "Processando" por horas quase sempre foram interrompidas
 * (a aba foi fechada ou o servidor caiu no meio). Mostramos como "Parada" para não
 * parecer que ainda estão rodando.
 */
export const HORAS_PARA_PARADO = 6;

export function jobParado(
  job: { status: string; iniciado_em?: string | null },
  agora: Date = new Date(),
): boolean {
  if (job.status !== "processando" && job.status !== "aguardando") return false;
  if (!job.iniciado_em) return false;
  const inicio = new Date(job.iniciado_em).getTime();
  if (Number.isNaN(inicio)) return false;
  return agora.getTime() - inicio > HORAS_PARA_PARADO * 60 * 60 * 1000;
}

export const DICA_PARADO = "Esta importação foi interrompida. Se ainda precisar dos dados, envie o arquivo de novo.";
