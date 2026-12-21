/**
 * Junta os vários tipos de notificação em poucos grupos que fazem sentido no dia a dia,
 * para a tela de Notificações poder filtrar por assunto.
 */
export type CategoriaNotificacao = "prazos" | "publicacoes" | "tarefas" | "avisos" | "ia" | "outras";

export const CATEGORIAS_NOTIFICACAO: { v: CategoriaNotificacao; l: string }[] = [
  { v: "prazos", l: "Prazos e audiências" },
  { v: "publicacoes", l: "Publicações e andamentos" },
  { v: "tarefas", l: "Tarefas" },
  { v: "avisos", l: "Avisos do escritório" },
  { v: "ia", l: "Relatórios e IA" },
  { v: "outras", l: "Outras" },
];

export function categoriaDaNotificacao(tipo: string | null | undefined): CategoriaNotificacao {
  const t = (tipo ?? "").toLowerCase();
  if (!t) return "outras";
  if (t.includes("prazo") || t.includes("audiencia")) return "prazos";
  if (t.startsWith("djen") || t.startsWith("datajud") || t.includes("publica") || t.includes("andamento") || t === "tjmt" || t === "oab") {
    return "publicacoes";
  }
  if (t.startsWith("tarefa") || t === "controladoria" || t === "estagiaria") return "tarefas";
  if (t.startsWith("mural") || t.startsWith("marketing") || t === "aviso") return "avisos";
  if (t.startsWith("ia_") || t.includes("analise") || t.includes("peticao") || t.includes("relatorio") || t.includes("financeiro")) {
    return "ia";
  }
  return "outras";
}
