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
  const ehEmpresa = (c.cpf_cnpj ?? "").replace(/\D/g, "").length === 14;
  if (!c.nascimento && !ehEmpresa) faltas.push("Nascimento");
  return faltas;
}

export function cadastroIncompleto(c: DadosCadastroBasico): boolean {
  return faltasNoCadastro(c).length > 0;
}

export interface CamposParaCompletar {
  cpf_cnpj?: string;
  whatsapp?: string;
  nascimento?: string;
}

export interface ResultadoCompletar {
  /** Só os campos preenchidos e válidos, prontos para gravar no cliente. */
  payload: { cpf_cnpj?: string; whatsapp?: string; telefones?: string[]; nascimento?: string };
  erros: Partial<Record<keyof CamposParaCompletar, string>>;
}

const soDigitos = (v: string) => v.replace(/\D/g, "");

/**
 * Confere o que a pessoa digitou na tela de completar cadastros e monta só o que deve
 * ser gravado. Campo vazio é ignorado (fica para depois); campo inválido vira erro.
 */
export function montarAtualizacaoCadastro(
  campos: CamposParaCompletar,
  atual: DadosCadastroBasico,
  validarDocumento: (v: string) => boolean,
  hoje: string = new Date().toISOString().slice(0, 10),
): ResultadoCompletar {
  const payload: ResultadoCompletar["payload"] = {};
  const erros: ResultadoCompletar["erros"] = {};

  const doc = soDigitos(campos.cpf_cnpj ?? "");
  if (doc) {
    if (!validarDocumento(doc)) erros.cpf_cnpj = doc.length > 11 ? "CNPJ inválido" : "CPF inválido";
    else payload.cpf_cnpj = doc;
  }

  const fone = soDigitos(campos.whatsapp ?? "");
  if (fone) {
    if (fone.length < 10 || fone.length > 11) erros.whatsapp = "Telefone deve ter DDD e 8 ou 9 dígitos";
    else {
      payload.whatsapp = fone;
      const atuais = (atual.telefones ?? []).filter((t): t is string => Boolean(t && soDigitos(t)));
      payload.telefones = atuais.length ? atuais : [fone];
    }
  }

  const nasc = (campos.nascimento ?? "").trim();
  if (nasc) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc) || nasc > hoje || nasc < "1900-01-01") erros.nascimento = "Data de nascimento inválida";
    else payload.nascimento = nasc;
  }

  return { payload, erros };
}
