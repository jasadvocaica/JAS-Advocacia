import { isValidCpfCnpj } from "@/lib/cpf";
import { onlyDigits } from "@/lib/format";

export function telefoneBrasileiroOpcionalValido(valor: string): boolean {
  const digitos = onlyDigits(valor);
  return digitos.length === 0 || digitos.length === 10 || digitos.length === 11;
}

export function cepBrasileiroOpcionalValido(valor: string): boolean {
  const digitos = onlyDigits(valor);
  return digitos.length === 0 || digitos.length === 8;
}

export function erroResponsavelLegal(
  idade: number | null,
  nome: string,
  cpf: string,
): string | null {
  if (idade === null || idade >= 18) return null;
  if (!nome.trim()) return "Informe o nome do responsável legal";
  const documento = onlyDigits(cpf);
  if (documento.length !== 11 || !isValidCpfCnpj(documento)) {
    return "Informe um CPF válido para o responsável legal";
  }
  return null;
}

export function temContatoPrincipal(whatsapp: string, email: string): boolean {
  return onlyDigits(whatsapp).length > 0 || email.trim().length > 0;
}

export function normalizarNomeCliente(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export type CampoCadastroCliente =
  | "nome"
  | "cpf_cnpj"
  | "renda_mensal"
  | "whatsapp"
  | "telefone_adicional"
  | "email"
  | "cep"
  | "contato_emergencia_telefone"
  | "responsavel_legal";

/** Ordem em que os campos aparecem na tela (usada para focar o primeiro erro). */
export const ORDEM_CAMPOS_CADASTRO_CLIENTE: CampoCadastroCliente[] = [
  "nome",
  "cpf_cnpj",
  "renda_mensal",
  "whatsapp",
  "telefone_adicional",
  "email",
  "cep",
  "contato_emergencia_telefone",
  "responsavel_legal",
];

export interface DadosValidacaoCadastroCliente {
  nome: string;
  cpf_cnpj: string;
  tipo_pessoa: string;
  whatsapp: string;
  telefone_adicional: string;
  email: string;
  cep: string;
  renda_mensal: string;
  contato_emergencia_telefone: string;
  responsavel_legal_nome: string;
  responsavel_legal_cpf: string;
  responsavel_legal_telefone: string;
  status: string;
}

/**
 * Valida o cadastro de cliente e devolve a mensagem de cada campo com problema,
 * para mostrar o erro ao lado do campo (em vez de um aviso solto).
 */
export function errosDoCadastroCliente(
  form: DadosValidacaoCadastroCliente,
  opcoes: { isEdit: boolean; idade: number | null; rendaValida: boolean },
): Partial<Record<CampoCadastroCliente, string>> {
  const erros: Partial<Record<CampoCadastroCliente, string>> = {};
  if (!form.nome.trim()) erros.nome = "Informe o nome ou razão social";

  const documento = onlyDigits(form.cpf_cnpj);
  const fisica = form.tipo_pessoa === "fisica";
  if (documento && (documento.length !== (fisica ? 11 : 14) || !isValidCpfCnpj(documento))) {
    erros.cpf_cnpj = fisica ? "CPF inválido" : "CNPJ inválido";
  }

  if (form.renda_mensal.trim() && !opcoes.rendaValida) {
    erros.renda_mensal = "Informe uma renda válida, por exemplo 1.234,56";
  }

  if (!telefoneBrasileiroOpcionalValido(form.whatsapp)) erros.whatsapp = "WhatsApp inválido: use DDD + número";
  if (!telefoneBrasileiroOpcionalValido(form.telefone_adicional)) {
    erros.telefone_adicional = "Telefone inválido: use DDD + número";
  }
  if (!opcoes.isEdit && form.status === "ativo" && !temContatoPrincipal(form.whatsapp, form.email)) {
    erros.whatsapp = erros.whatsapp ?? "Preencha o WhatsApp ou o e-mail";
    erros.email = "Preencha o WhatsApp ou o e-mail";
  }

  if (!cepBrasileiroOpcionalValido(form.cep)) erros.cep = "CEP inválido: use 8 dígitos";
  if (!telefoneBrasileiroOpcionalValido(form.contato_emergencia_telefone)) {
    erros.contato_emergencia_telefone = "Telefone de emergência inválido: use DDD + número";
  }

  const erroResponsavel = erroResponsavelLegal(opcoes.idade, form.responsavel_legal_nome, form.responsavel_legal_cpf);
  if (erroResponsavel) erros.responsavel_legal = erroResponsavel;
  else if (!telefoneBrasileiroOpcionalValido(form.responsavel_legal_telefone)) {
    erros.responsavel_legal = "Telefone do responsável legal inválido: use DDD + número";
  }
  return erros;
}
