/** Teses do escritório: um nome só para o que cada pessoa escreve de um jeito no "tipo de ação". */
export type TeseId =
  | "maternidade" | "acidente" | "incapacidade" | "bpc" | "aposentadoria" | "pensao" | "revisao"
  | "veiculo" | "aplicativo" | "trabalhista" | "outra" | "sem_tese";

export const TESES: { id: TeseId; nome: string; reconhece?: RegExp }[] = [
  { id: "maternidade", nome: "Salário-maternidade", reconhece: /maternidade/ },
  { id: "acidente", nome: "Auxílio-acidente", reconhece: /auxilio[- ]acidente|acidente de (trabalho|qualquer)/ },
  { id: "bpc", nome: "BPC/LOAS", reconhece: /\bbpc\b|\bloas\b|prestacao continuada/ },
  { id: "incapacidade", nome: "Benefício por incapacidade", reconhece: /incapacidade|auxilio[- ]doenca|invalidez/ },
  { id: "pensao", nome: "Pensão por morte", reconhece: /pensao por morte/ },
  { id: "revisao", nome: "Revisão de benefício", reconhece: /revisao/ },
  { id: "aposentadoria", nome: "Aposentadoria", reconhece: /aposentadoria/ },
  { id: "aplicativo", nome: "Conta bloqueada em aplicativo", reconhece: /aplicativo|uber|ifood|\b99\b|conta bloqueada|desbloqueio/ },
  { id: "veiculo", nome: "Veículo", reconhece: /veiculo|\bipva\b|detran/ },
  { id: "trabalhista", nome: "Trabalhista", reconhece: /trabalhista|verbas rescisorias|horas extras|reclamacao trabalh|rescisao indireta/ },
  { id: "outra", nome: "Outra" },
  { id: "sem_tese", nome: "Sem tese anotada" },
];
export const nomeDaTese = (id: TeseId) => TESES.find((t) => t.id === id)!.nome;

const limpa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function teseDoTexto(...textos: (string | null | undefined)[]): TeseId {
  const t = limpa(textos.filter(Boolean).join(" ")).trim();
  if (!t) return "sem_tese";
  return TESES.find((x) => x.reconhece?.test(t))?.id ?? "outra";
}

// ---------- quanto rende cada tese ----------
export interface ContratoTese {
  id: string;
  data_assinatura: string | null;
  criado_em: string;
  status: string;
  processo: { tipo_acao: string | null; area_direito: string | null } | null;
}
export interface PagamentoTese { contrato_id: string; valor_recebido: number; data_pagamento: string }
export interface RepasseTese { contrato_id: string; valor_repasse: number; status: string }
export interface ParcelaTese { contrato_id: string; valor: number; status: string; data_vencimento: string }

export interface LinhaTese {
  tese: TeseId;
  contratos: number;
  recebido: number;
  repasses: number;
  /** Recebido menos o que é do parceiro. */
  fica: number;
  aReceber: number;
  atrasado: number;
  porContrato: number;
  /** Média de dias entre a assinatura e o primeiro pagamento, só de quem já pagou. */
  diasAteReceber: number | null;
}

const arred = (n: number) => Math.round(n * 100) / 100;

export function resumoPorTese(
  contratos: ContratoTese[], pagamentos: PagamentoTese[], repasses: RepasseTese[], parcelas: ParcelaTese[], hoje: string,
): LinhaTese[] {
  const soma = <T,>(l: T[], chave: (x: T) => string, valor: (x: T) => number) => {
    const m = new Map<string, number>();
    for (const x of l) m.set(chave(x), (m.get(chave(x)) ?? 0) + (Number(valor(x)) || 0));
    return m;
  };
  const recebido = soma(pagamentos, (p) => p.contrato_id, (p) => p.valor_recebido);
  const repasse = soma(repasses.filter((r) => r.status !== "cancelado"), (r) => r.contrato_id, (r) => r.valor_repasse);
  const abertas = parcelas.filter((p) => !["pago", "paga", "cancelado", "cancelada"].includes(p.status));
  const aReceber = soma(abertas, (p) => p.contrato_id, (p) => p.valor);
  const atrasado = soma(abertas.filter((p) => p.data_vencimento.slice(0, 10) < hoje), (p) => p.contrato_id, (p) => p.valor);
  const primeiro = new Map<string, string>();
  for (const p of pagamentos) {
    const d = primeiro.get(p.contrato_id);
    if (!d || p.data_pagamento < d) primeiro.set(p.contrato_id, p.data_pagamento);
  }

  const grupos = new Map<TeseId, ContratoTese[]>();
  for (const c of contratos) {
    const t = teseDoTexto(c.processo?.tipo_acao);
    grupos.set(t, [...(grupos.get(t) ?? []), c]);
  }
  return [...grupos.entries()].map(([tese, lista]) => {
    const total = (m: Map<string, number>) => arred(lista.reduce((n, c) => n + (m.get(c.id) ?? 0), 0));
    const dias = lista.flatMap((c) => {
      const p = primeiro.get(c.id);
      if (!p || !c.data_assinatura) return [];
      const n = Math.round((Date.parse(p.slice(0, 10)) - Date.parse(c.data_assinatura.slice(0, 10))) / 86400000);
      return n >= 0 ? [n] : [];
    });
    const r = total(recebido), rep = total(repasse);
    return {
      tese, contratos: lista.length, recebido: r, repasses: rep, fica: arred(r - rep),
      aReceber: total(aReceber), atrasado: total(atrasado),
      porContrato: arred((r - rep) / lista.length),
      diasAteReceber: dias.length ? Math.round(dias.reduce((a, b) => a + b, 0) / dias.length) : null,
    };
  }).sort((a, b) => b.fica - a.fica || b.contratos - a.contratos);
}
