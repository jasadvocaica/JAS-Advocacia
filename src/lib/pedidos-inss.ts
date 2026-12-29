import { calcularPrazo, voltarDiasUteis, type FeriadoCadastrado } from "@/lib/prazos-forenses";

export type FaseInss = "em_analise" | "exigencia" | "pericia" | "recurso" | "deferido" | "indeferido" | "sem_fase";

/** Ordem do painel: o que pede ação da equipe vem primeiro. */
export const FASES_INSS: { id: FaseInss; titulo: string; texto: string }[] = [
  { id: "exigencia", titulo: "Com exigência", texto: "Com exigência" },
  { id: "indeferido", titulo: "Negados", texto: "Indeferido" },
  { id: "pericia", titulo: "Com perícia", texto: "Perícia marcada" },
  { id: "em_analise", titulo: "Em análise", texto: "Em análise" },
  { id: "recurso", titulo: "Em recurso", texto: "Em recurso" },
  { id: "deferido", titulo: "Concedidos", texto: "Deferido" },
  { id: "sem_fase", titulo: "Sem situação anotada", texto: "" },
];
export const textoDaFase = (f: FaseInss) => FASES_INSS.find((x) => x.id === f)!.texto;

const limpa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Lê a fase que a equipe escreveu à mão no processo. O que não reconhece fica "sem situação", nunca some. */
export function faseDoTexto(texto?: string | null): FaseInss {
  const t = limpa(texto ?? "");
  if (!t.trim()) return "sem_fase";
  if (/recurso|crps|junta de recursos|conselho/.test(t)) return "recurso";
  if (/exigencia/.test(t)) return "exigencia";
  if (/indeferi|negad|cessad/.test(t)) return "indeferido";
  if (/deferi|concedid|implantad/.test(t)) return "deferido";
  if (/pericia|avaliacao social/.test(t)) return "pericia";
  if (/analise|protocol|aguardando|andamento|pedido feito/.test(t)) return "em_analise";
  return "sem_fase";
}

const dia = 86400000;
export function diasDesde(iso: string | null | undefined, hoje: Date): number | null {
  if (!iso) return null;
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  const n = Math.floor((Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - Date.UTC(a, m - 1, d)) / dia);
  return Number.isFinite(n) ? n : null;
}

/** Dias sem novidade: conta do que aconteceu por último no pedido. */
export function diasSemNovidade(datas: (string | null | undefined)[], hoje: Date): number | null {
  const validas = datas.map((d) => diasDesde(d, hoje)).filter((n): n is number => n !== null && n >= 0);
  return validas.length ? Math.min(...validas) : null;
}

export type AvisoInss = "exigencia" | "indeferimento";
export const PRAZO_INSS_DIAS = 30;

export interface TarefaInss {
  titulo: string;
  descricao: string;
  data_intimacao: string;
  data_prazo_judicial: string;
  data_prazo_interno: string;
}

/** Monta a tarefa com o prazo de 30 dias corridos contados da ciência. */
export function tarefaDoAviso(
  p: { tipo: AvisoInss; ciencia: string; nomeCliente: string; detalhe?: string; feriados?: FeriadoCadastrado[] },
): TarefaInss {
  const { dataFinal } = calcularPrazo({ data: p.ciencia, dias: PRAZO_INSS_DIAS, diasUteis: false, foro: "inss", feriados: p.feriados });
  const exigencia = p.tipo === "exigencia";
  return {
    titulo: `${exigencia ? "Cumprir exigência do INSS" : "Decidir recurso ou ação: pedido negado no INSS"} · ${p.nomeCliente}`,
    descricao: [
      exigencia
        ? "O INSS pediu documento ou informação. Se precisar de mais tempo, peça prorrogação antes de vencer."
        : "O prazo é o do recurso administrativo. A ação na Justiça tem outra contagem.",
      p.detalhe?.trim() ? `O que consta: ${p.detalhe.trim()}` : "",
      "Prazo calculado pelo sistema: 30 dias corridos da ciência. Confira no Meu INSS.",
    ].filter(Boolean).join("\n"),
    data_intimacao: p.ciencia.slice(0, 10),
    data_prazo_judicial: dataFinal,
    data_prazo_interno: voltarDiasUteis(dataFinal, 5, p.feriados),
  };
}
