import { describe, expect, it } from "vitest";
import { cadastroIncompleto, faltasNoCadastro } from "./cadastro-incompleto";

describe("faltasNoCadastro", () => {
  it("aponta tudo o que falta num cadastro vazio", () => {
    expect(faltasNoCadastro({})).toEqual(["CPF/CNPJ", "Telefone", "Nascimento"]);
  });

  it("aceita telefone da lista quando não há WhatsApp", () => {
    expect(
      faltasNoCadastro({ cpf_cnpj: "123.456.789-09", telefones: ["", "(65) 99999-0000"], nascimento: "1990-01-01" }),
    ).toEqual([]);
  });

  it("não conta campo só com espaços ou pontuação", () => {
    expect(faltasNoCadastro({ cpf_cnpj: " . - ", whatsapp: " ", nascimento: "1990-01-01" })).toEqual([
      "CPF/CNPJ",
      "Telefone",
    ]);
  });

  it("cadastroIncompleto é falso quando está tudo preenchido", () => {
    expect(cadastroIncompleto({ cpf_cnpj: "12345678909", whatsapp: "65999990000", nascimento: "1990-01-01" })).toBe(false);
    expect(cadastroIncompleto({ cpf_cnpj: "12345678909", whatsapp: "65999990000" })).toBe(true);
  });
});
