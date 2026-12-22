/**
 * Junta os vários tipos de notificação em poucos grupos que fazem sentido no dia a dia,
 * para a tela de Notificações poder filtrar por assunto. Os lembretes de pauta do
 * marketing ficam separados dos prazos de processos, para os prazos não se perderem.
 */
export type CategoriaNotificacao =
  | "prazos"
  | "controladoria"
  | "marketing"
  | "publicacoes"
  | "tarefas"
  | "avisos"
  | "ia"
  | "outras";

export const CATEGORIAS_NOTIFICACAO: { v: CategoriaNotificacao; l: string }[] = [
  { v: "prazos", l: "Prazos de processos" },
  { v: "publicacoes", l: "Publicações e andamentos" },
  { v: "controladoria", l: "Prazos internos" },
  { v: "tarefas", l: "Tarefas" },
  { v: "marketing", l: "Marketing" },
  { v: "avisos", l: "Avisos do escritório" },
  { v: "ia", l: "Relatórios e IA" },
  { v: "outras", l: "Outras" },
];

export interface NotificacaoClassificavel {
  tipo?: string | null;
  titulo?: string | null;
  descricao?: string | null;
}

const PRAZOS_INTERNOS = new Set(["prazo_atrasado", "prazo_24h", "prazo_48h", "prazo_atrasado_gestao", "atribuicao"]);

const ehMarketing = (texto: string) => /^\s*marketing\b/i.test(texto);

export function categoriaDaNotificacao(n: string | null | undefined | NotificacaoClassificavel): CategoriaNotificacao {
  const obj: NotificacaoClassificavel = typeof n === "object" && n !== null ? n : { tipo: n as string | null | undefined };
  const t = (obj.tipo ?? "").toLowerCase();
  const texto = `${obj.descricao ?? ""}`;
  if (t.startsWith("marketing") || ehMarketing(texto) || ehMarketing(obj.titulo ?? "")) return "marketing";
  if (!t) return "outras";
  if (PRAZOS_INTERNOS.has(t)) return "controladoria";
  if (t.includes("prazo") || t.includes("audiencia")) return "prazos";
  if (t.startsWith("djen") || t.startsWith("datajud") || t.includes("publica") || t.includes("andamento") || t === "tjmt" || t === "oab") {
    return "publicacoes";
  }
  if (t.startsWith("tarefa") || t === "controladoria" || t === "estagiaria") return "tarefas";
  if (t.startsWith("mural") || t === "aviso") return "avisos";
  if (t.startsWith("ia_") || t.includes("analise") || t.includes("peticao") || t.includes("relatorio") || t.includes("financeiro")) {
    return "ia";
  }
  return "outras";
}

/** Notificações lidas há mais de `dias` dias, que o botão de limpeza pode apagar. */
export function notificacoesLidasAntigas<T extends { lida: boolean; criado_em: string }>(
  items: T[],
  dias = 30,
  agora: Date = new Date(),
): T[] {
  const limite = agora.getTime() - dias * 24 * 60 * 60 * 1000;
  return items.filter((n) => n.lida && new Date(n.criado_em).getTime() < limite);
}
