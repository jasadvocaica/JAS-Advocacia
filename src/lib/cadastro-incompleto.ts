/**
 * Diz o que falta no cadastro de um cliente para o dia a dia do escritório:
 * CPF/CNPJ, um telefone ou WhatsApp e a data de nascimento.
 */
export interface DadosCadastroBasico {
  cpf_cnpj?: string | null;
  whatsapp?: string | null;
  telefones?: (string | null)[] | null;
  nascimento?: string | null;
}

export type FaltaCadastro = "CPF/CNPJ" | "Telefone" | "Nascimento";

const preenchido = (v?: string | null) => Boolean(v && v.replace(/\D/g, "").length > 0);

export function faltasNoCadastro(c: DadosCadastroBasico): FaltaCadastro[] {
  const faltas: FaltaCadastro[] = [];
  if (!preenchido(c.cpf_cnpj)) faltas.push("CPF/CNPJ");
  const temFone = preenchido(c.whatsapp) || (c.telefones ?? []).some((t) => preenchido(t));
  if (!temFone) faltas.push("Telefone");
  if (!c.nascimento) faltas.push("Nascimento");
  return faltas;
}

export function cadastroIncompleto(c: DadosCadastroBasico): boolean {
  return faltasNoCadastro(c).length > 0;
}
