// Opções dos formulários do financeiro. Os valores são os que o banco aceita
// (checks de honorarios_contratos, honorarios_pagamentos e honorarios_repasses);
// um valor fora daqui faz a gravação ser recusada.
export interface Opcao { value: string; label: string }

export const BASES_CALCULO_EXITO: Opcao[] = [
  { value: "proveito_economico", label: "Proveito econômico (valor recebido)" },
  { value: "atrasados", label: "Atrasados" },
  { value: "beneficio_mensal", label: "Benefício mensal" },
  { value: "indenizacao", label: "Indenização ou condenação" },
  { value: "personalizado", label: "Outra (descreva nas observações)" },
];
export const BASE_CALCULO_EXITO_PADRAO = "proveito_economico";

export const FORMAS_PAGAMENTO: Opcao[] = [
  { value: "pix", label: "PIX" },
  { value: "ted_doc", label: "Transferência" },
  { value: "deposito", label: "Depósito" },
  { value: "boleto", label: "Boleto" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cartao_credito", label: "Cartão de crédito" },
  { value: "cartao_debito", label: "Cartão de débito" },
  { value: "outro", label: "Cheque ou outra" },
];

export const TIPOS_PAGAMENTO: Opcao[] = [
  { value: "regular", label: "Regular" },
  { value: "exito", label: "Êxito" },
  { value: "entrada", label: "Entrada ou adiantamento" },
  { value: "acordo", label: "Acordo" },
];

export const FORMAS_REPASSE: Opcao[] = [
  { value: "pix", label: "PIX" },
  { value: "ted_doc", label: "Transferência" },
  { value: "deposito", label: "Depósito" },
  { value: "outro", label: "Dinheiro ou outra" },
];

/** Rascunho antigo pode guardar uma opção que o banco não aceita mais. */
export function opcaoValida(opcoes: Opcao[], valor: string | null | undefined, padrao: string): string {
  return opcoes.some((o) => o.value === valor) ? (valor as string) : padrao;
}
