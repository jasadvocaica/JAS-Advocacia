import type { Situacao } from "@/lib/central/tipos";

export const TITULO: Record<Situacao, string> = {
  sem_retorno: "Sem retorno do escritório", responder: "Para responder", chamar: "Chamar hoje",
  sem_proximo: "Sem próximo contato marcado", esperando: "Esperando a pessoa", encerrada: "Encerradas",
};
