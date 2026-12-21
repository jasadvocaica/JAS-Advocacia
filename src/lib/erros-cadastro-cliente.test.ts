import { describe, expect, it } from "vitest";
import { errosDoCadastroCliente, type DadosValidacaoCadastroCliente } from "./validacoes-cadastro-cliente";

const BASE: DadosValidacaoCadastroCliente = {
  nome: "Maria da Silva",
  cpf_cnpj: "",
  tipo_pessoa: "fisica",
  whatsapp: "(65) 99999-4444",
  telefone_adicional: "",
  email: "",
  cep: "",
  renda_mensal: "",
  contato_emergencia_telefone: "",
  responsavel_legal_nome: "",
  responsavel_legal_cpf: "",
  responsavel_legal_telefone: "",
  status: "ativo",
};
const OPCOES = { isEdit: false, idade: 30, rendaValida: true };

describe("errosDoCadastroCliente", () => {
  it("não aponta erro num cadastro correto", () => {
    expect(errosDoCadastroCliente(BASE, OPCOES)).toEqual({});
  });

  it("aponta cada campo com problema de uma vez", () => {
    const erros = errosDoCadastroCliente(
      { ...BASE, nome: " ", cpf_cnpj: "123.456.789-00", whatsapp: "", cep: "7800" },
      OPCOES,
    );
    expect(erros.nome).toBe("Informe o nome ou razão social");
    expect(erros.cpf_cnpj).toBe("CPF inválido");
    expect(erros.whatsapp).toBe("Preencha o WhatsApp ou o e-mail");
    expect(erros.email).toBe("Preencha o WhatsApp ou o e-mail");
    expect(erros.cep).toBe("CEP inválido: use 8 dígitos");
  });

  it("não exige contato ao editar nem para prospecto", () => {
    expect(errosDoCadastroCliente({ ...BASE, whatsapp: "" }, { ...OPCOES, isEdit: true })).toEqual({});
    expect(errosDoCadastroCliente({ ...BASE, whatsapp: "", status: "prospecto" }, OPCOES)).toEqual({});
  });

  it("aponta renda inválida e responsável legal de menor", () => {
    const erros = errosDoCadastroCliente({ ...BASE, renda_mensal: "abc" }, { ...OPCOES, idade: 15, rendaValida: false });
    expect(erros.renda_mensal).toBeDefined();
    expect(erros.responsavel_legal).toBe("Informe o nome do responsável legal");
  });

  it("aceita CNPJ válido para pessoa jurídica", () => {
    expect(errosDoCadastroCliente({ ...BASE, tipo_pessoa: "juridica", cpf_cnpj: "11.222.333/0001-81" }, OPCOES)).toEqual({});
  });
});
