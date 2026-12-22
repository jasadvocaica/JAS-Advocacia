/**
 * Domínio da Central Pré-processual e da Operação Escritório em Dia.
 * Regras puras (sem Supabase) — espelham as restrições do banco
 * (migration 20261206210000_juris_one_preprocessual_mutirao.sql).
 */
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";

/** As tabelas novas ainda não estão no types.ts gerado; acesso tipado localmente. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = supabase as unknown as SupabaseClient<any>;

export const ETAPAS = [
  { v: "contrato_fechado", l: "Contrato fechado" },
  { v: "onboarding", l: "Onboarding" },
  { v: "documentacao_pendente", l: "Documentação pendente" },
  { v: "analise_juridica", l: "Análise jurídica" },
  { v: "elaboracao", l: "Elaboração" },
  { v: "revisao", l: "Revisão" },
  { v: "pronto_protocolo", l: "Pronto para protocolo" },
  { v: "protocolado", l: "Protocolado" },
  { v: "suspenso", l: "Suspenso justificadamente" },
  { v: "encerrado", l: "Encerrado ou cancelado" },
] as const;
export type Etapa = (typeof ETAPAS)[number]["v"];
export const ETAPAS_FINAIS: Etapa[] = ["protocolado", "encerrado"];
/** Colunas exibidas no Kanban (finais ficam fora para não poluir o quadro). */
export const ETAPAS_KANBAN: Etapa[] = ETAPAS.map((e) => e.v).filter((e) => !ETAPAS_FINAIS.includes(e));

export const MOTIVOS = [
  { v: "documentacao_incompleta", l: "Documentação incompleta" },
  { v: "cliente_sem_retorno", l: "Cliente sem retorno" },
  { v: "procuracao_pendente", l: "Procuração pendente" },
  { v: "contrato_pendente_assinatura", l: "Contrato pendente de assinatura" },
  { v: "laudo_medico_pendente", l: "Laudo médico pendente" },
  { v: "analise_juridica_pendente", l: "Análise jurídica pendente" },
  { v: "calculos_pendentes", l: "Cálculos pendentes" },
  { v: "elaboracao_pendente", l: "Elaboração pendente" },
  { v: "revisao_pendente", l: "Revisão pendente" },
  { v: "pendencia_administrativa", l: "Pendência administrativa" },
  { v: "pendencia_financeira", l: "Pendência financeira" },
  { v: "pendencia_interna", l: "Pendência interna" },
  { v: "dependencia_terceiros", l: "Dependência de terceiros" },
  { v: "impedimento_juridico", l: "Impedimento jurídico" },
  { v: "outros", l: "Outros motivos justificados" },
] as const;
export type Motivo = (typeof MOTIVOS)[number]["v"];

export const ORIGENS_PENDENCIA = [
  { v: "cliente", l: "Depende do cliente" },
  { v: "escritorio", l: "Depende do escritório" },
  { v: "terceiros", l: "Depende de terceiros" },
] as const;
export type OrigemPendencia = (typeof ORIGENS_PENDENCIA)[number]["v"];

/** Motivo → origem sugerida (a usuária pode alterar). */
export const ORIGEM_SUGERIDA: Partial<Record<Motivo, OrigemPendencia>> = {
  documentacao_incompleta: "cliente",
  cliente_sem_retorno: "cliente",
  procuracao_pendente: "cliente",
  contrato_pendente_assinatura: "cliente",
  laudo_medico_pendente: "cliente",
  analise_juridica_pendente: "escritorio",
  calculos_pendentes: "escritorio",
  elaboracao_pendente: "escritorio",
  revisao_pendente: "escritorio",
  pendencia_interna: "escritorio",
  pendencia_financeira: "escritorio",
  dependencia_terceiros: "terceiros",
  pendencia_administrativa: "terceiros",
};

export const AREAS = [
  "Previdenciário", "Família", "Cível", "Trabalhista", "Consumidor", "Tributário", "Bancário", "Administrativo", "Outra",
];

export interface CasoJuridico {
  id: string;
  cliente_id: string;
  contrato_id: string | null;
  servico_id: string | null;
  processo_id: string | null;
  titulo: string;
  area: string;
  tipo_acao: string;
  data_contratacao: string;
  responsavel_id: string | null;
  etapa: Etapa;
  motivo_pendencia: Motivo | null;
  pendencia_origem: OrigemPendencia | null;
  documentos_faltantes: string | null;
  ultimo_contato: string | null;
  proxima_providencia: string | null;
  data_acompanhamento: string | null;
  prazo_interno: string | null;
  risco_juridico: boolean;
  riscos: string | null;
  justificativa_suspensao: string | null;
  motivo_encerramento: string | null;
  protocolado_em: string | null;
  protocolo_numero: string | null;
  observacoes: string | null;
  criado_em: string;
  atualizado_em: string;
  clientes?: { nome: string; cpf_cnpj: string | null } | null;
}

export const CASO_SELECT =
  "id, cliente_id, contrato_id, servico_id, processo_id, titulo, area, tipo_acao, data_contratacao, responsavel_id, etapa, motivo_pendencia, pendencia_origem, documentos_faltantes, ultimo_contato, proxima_providencia, data_acompanhamento, prazo_interno, risco_juridico, riscos, justificativa_suspensao, motivo_encerramento, protocolado_em, protocolo_numero, observacoes, criado_em, atualizado_em, clientes(nome, cpf_cnpj)";

export const rotuloEtapa = (v: string | null | undefined) => ETAPAS.find((e) => e.v === v)?.l ?? v ?? "—";
export const rotuloMotivo = (v: string | null | undefined) => MOTIVOS.find((e) => e.v === v)?.l ?? v ?? "—";
export const rotuloOrigem = (v: string | null | undefined) => ORIGENS_PENDENCIA.find((e) => e.v === v)?.l ?? "—";

/** Data local (YYYY-MM-DD) sem depender de fuso UTC. */
export function hojeISO(agora: Date = new Date()): string {
  const y = agora.getFullYear();
  const m = String(agora.getMonth() + 1).padStart(2, "0");
  const d = String(agora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const DIAS_SEM_ATUALIZACAO = 7;

export type Alerta = "acompanhamento_vencido" | "acompanhamento_hoje" | "prazo_interno_vencido" | "sem_atualizacao" | "risco";

/** Alertas operacionais de um caso, na ordem de gravidade. */
export function alertasDoCaso(
  c: Pick<CasoJuridico, "etapa" | "data_acompanhamento" | "prazo_interno" | "atualizado_em" | "risco_juridico">,
  agora: Date = new Date(),
): Alerta[] {
  if (ETAPAS_FINAIS.includes(c.etapa)) return [];
  const hoje = hojeISO(agora);
  const out: Alerta[] = [];
  if (c.prazo_interno && c.prazo_interno < hoje) out.push("prazo_interno_vencido");
  if (c.data_acompanhamento && c.data_acompanhamento < hoje) out.push("acompanhamento_vencido");
  else if (c.data_acompanhamento === hoje) out.push("acompanhamento_hoje");
  const limite = agora.getTime() - DIAS_SEM_ATUALIZACAO * 86_400_000;
  if (c.atualizado_em && new Date(c.atualizado_em).getTime() < limite) out.push("sem_atualizacao");
  if (c.risco_juridico) out.push("risco");
  return out;
}

export const ROTULO_ALERTA: Record<Alerta, string> = {
  acompanhamento_vencido: "Acompanhamento vencido",
  acompanhamento_hoje: "Acompanhar hoje",
  prazo_interno_vencido: "Prazo interno vencido",
  sem_atualizacao: `Sem atualização há +${DIAS_SEM_ATUALIZACAO} dias`,
  risco: "Risco jurídico",
};

export interface CasoForm {
  cliente_id: string;
  titulo: string;
  area: string;
  tipo_acao: string;
  data_contratacao: string;
  responsavel_id: string;
  etapa: Etapa;
  motivo_pendencia: string;
  pendencia_origem: string;
  documentos_faltantes: string;
  ultimo_contato: string;
  proxima_providencia: string;
  data_acompanhamento: string;
  prazo_interno: string;
  risco_juridico: boolean;
  riscos: string;
  justificativa_suspensao: string;
  motivo_encerramento: string;
  observacoes: string;
  servico_id: string;
  contrato_id: string;
}

/** Validação do formulário — mesmas regras das CHECK constraints do banco, com mensagens claras. */
export function validarCaso(f: CasoForm): Record<string, string> {
  const e: Record<string, string> = {};
  const vazio = (s: string | null | undefined) => !s || !s.trim();
  if (vazio(f.cliente_id)) e.cliente_id = "Selecione o cliente.";
  if (vazio(f.titulo)) e.titulo = "Dê um nome curto ao caso (ex.: BPC idoso — Maria).";
  if (vazio(f.area)) e.area = "Informe a área jurídica.";
  if (vazio(f.tipo_acao)) e.tipo_acao = "Informe o tipo de ação ou serviço.";
  if (vazio(f.data_contratacao)) e.data_contratacao = "Informe a data da contratação.";
  const ativo = !ETAPAS_FINAIS.includes(f.etapa);
  if (ativo) {
    if (vazio(f.responsavel_id)) e.responsavel_id = "Todo caso precisa de responsável.";
    if (vazio(f.proxima_providencia)) e.proxima_providencia = "Descreva a próxima providência.";
    if (vazio(f.data_acompanhamento)) e.data_acompanhamento = "Defina a data de acompanhamento.";
  }
  if (f.etapa === "suspenso" && vazio(f.justificativa_suspensao)) e.justificativa_suspensao = "Suspensão exige justificativa.";
  if (f.etapa === "encerrado" && vazio(f.motivo_encerramento)) e.motivo_encerramento = "Informe o motivo do encerramento/cancelamento.";
  if (f.etapa === "protocolado") e.etapa = "Use o botão “Confirmar protocolo” para protocolar e vincular o processo.";
  if (f.motivo_pendencia === "outros" && vazio(f.observacoes)) e.observacoes = "Explique o motivo nas observações.";
  if (f.motivo_pendencia && vazio(f.pendencia_origem)) e.pendencia_origem = "Indique de quem depende a pendência.";
  return e;
}

/** Converte o formulário no payload do banco (strings vazias → null). */
export function payloadCaso(f: CasoForm) {
  const n = (s: string) => (s && s.trim() ? s.trim() : null);
  return {
    cliente_id: f.cliente_id,
    titulo: f.titulo.trim(),
    area: f.area.trim(),
    tipo_acao: f.tipo_acao.trim(),
    data_contratacao: f.data_contratacao,
    responsavel_id: n(f.responsavel_id),
    etapa: f.etapa,
    motivo_pendencia: n(f.motivo_pendencia),
    pendencia_origem: n(f.motivo_pendencia) ? n(f.pendencia_origem) : null,
    documentos_faltantes: n(f.documentos_faltantes),
    ultimo_contato: n(f.ultimo_contato),
    proxima_providencia: n(f.proxima_providencia),
    data_acompanhamento: n(f.data_acompanhamento),
    prazo_interno: n(f.prazo_interno),
    risco_juridico: f.risco_juridico,
    riscos: n(f.riscos),
    justificativa_suspensao: n(f.justificativa_suspensao),
    motivo_encerramento: n(f.motivo_encerramento),
    observacoes: n(f.observacoes),
    servico_id: n(f.servico_id),
    contrato_id: n(f.contrato_id),
  };
}

export function formVazio(parcial: Partial<CasoForm> = {}): CasoForm {
  return {
    cliente_id: "", titulo: "", area: "", tipo_acao: "", data_contratacao: hojeISO(),
    responsavel_id: "", etapa: "contrato_fechado", motivo_pendencia: "", pendencia_origem: "",
    documentos_faltantes: "", ultimo_contato: "", proxima_providencia: "", data_acompanhamento: "",
    prazo_interno: "", risco_juridico: false, riscos: "", justificativa_suspensao: "",
    motivo_encerramento: "", observacoes: "", servico_id: "", contrato_id: "",
    ...parcial,
  };
}

export function formDeCaso(c: CasoJuridico): CasoForm {
  const s = (v: string | null | undefined) => v ?? "";
  return formVazio({
    cliente_id: c.cliente_id, titulo: c.titulo, area: c.area, tipo_acao: c.tipo_acao,
    data_contratacao: c.data_contratacao, responsavel_id: s(c.responsavel_id), etapa: c.etapa,
    motivo_pendencia: s(c.motivo_pendencia), pendencia_origem: s(c.pendencia_origem),
    documentos_faltantes: s(c.documentos_faltantes), ultimo_contato: s(c.ultimo_contato),
    proxima_providencia: s(c.proxima_providencia), data_acompanhamento: s(c.data_acompanhamento),
    prazo_interno: s(c.prazo_interno), risco_juridico: c.risco_juridico, riscos: s(c.riscos),
    justificativa_suspensao: s(c.justificativa_suspensao), motivo_encerramento: s(c.motivo_encerramento),
    observacoes: s(c.observacoes), servico_id: s(c.servico_id), contrato_id: s(c.contrato_id),
  });
}

/** Mensagem compreensível para erros do banco (constraints, RLS, migration ausente). */
export function mensagemErro(err: unknown): string {
  const e = err as { message?: string; code?: string } | null;
  const msg = e?.message ?? String(err ?? "");
  if (migracaoPendente(err)) return "O módulo ainda não foi ativado no banco de dados. Avise a gestora para aplicar a atualização (docs/DEPLOYMENT.md).";
  if (e?.code === "42501" || /row-level security|Sem permissão|permission denied/i.test(msg)) return "Você não tem permissão para esta ação.";
  if (/casos_em_andamento_completos/.test(msg)) return "Casos em andamento precisam de responsável, próxima providência e data de acompanhamento.";
  if (/casos_suspensao_justificada/.test(msg)) return "Suspensão exige justificativa.";
  if (/casos_encerramento_justificado/.test(msg)) return "Informe o motivo do encerramento.";
  if (/mutirao_pendencia_descrita/.test(msg)) return "Descreva a pendência identificada.";
  return msg || "Erro inesperado. Tente novamente.";
}

export function migracaoPendente(err: unknown): boolean {
  const e = err as { message?: string; code?: string } | null;
  return e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202"
    || /could not find the (table|function)|relation .* does not exist|schema cache/i.test(e?.message ?? "");
}

// ------------------------------------------------------------------
// Operação Escritório em Dia
// ------------------------------------------------------------------
export const SITUACOES_MUTIRAO = [
  { v: "nao_conferido", l: "Não conferido", cls: "bg-muted text-muted-foreground" },
  { v: "em_conferencia", l: "Em conferência", cls: "bg-primary/10 text-primary" },
  { v: "regularizado", l: "Regularizado", cls: "bg-success/15 text-success" },
  { v: "pendencia", l: "Pendência identificada", cls: "bg-warning/15 text-warning" },
  { v: "aguardando_gestora", l: "Aguardando decisão da gestora", cls: "bg-gold/20 text-gold-dark" },
] as const;
export type SituacaoMutirao = (typeof SITUACOES_MUTIRAO)[number]["v"];
export const situacaoInfo = (v: string | null | undefined) =>
  SITUACOES_MUTIRAO.find((s) => s.v === (v ?? "nao_conferido")) ?? SITUACOES_MUTIRAO[0];
export const situacaoExigeObservacao = (s: SituacaoMutirao) => s === "pendencia" || s === "aguardando_gestora";

export interface IndicadoresMutirao {
  total_clientes: number;
  nao_conferido: number;
  em_conferencia: number;
  regularizado: number;
  pendencia: number;
  aguardando_gestora: number;
  sem_conferente: number;
  contratos_identificados: number;
  contratos_sem_encaminhamento: number;
  casos_total: number;
  casos_ativos: number;
  casos_documentacao_pendente: number;
  casos_sem_responsavel: number;
  casos_sem_atualizacao: number;
  casos_acompanhamento_vencido: number;
  casos_risco: number;
  casos_prontos_protocolo: number;
  casos_protocolados: number;
  percentual_regularizacao: number;
  por_conferente: { conferente_id: string; total: number; regularizados: number; com_pendencia: number }[];
  gerado_em: string;
}

export const percentual = (parte: number, total: number) => (total > 0 ? Math.round((1000 * parte) / total) / 10 : 0);

/** Troca códigos de etapa no texto do histórico pelos rótulos legíveis. */
export function legivelHistorico(texto: string): string {
  return ETAPAS.reduce((t, e) => t.split(e.v).join(e.l), texto);
}
