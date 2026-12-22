import { describe, expect, it } from "vitest";
import { cadastroIncompleto, faltasNoCadastro, montarAtualizacaoCadastro } from "./cadastro-incompleto";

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

describe("montarAtualizacaoCadastro", () => {
  const valido = (d: string) => d === "52998224725";
  const hoje = "2026-12-21";

  it("grava só o que foi preenchido e é válido", () => {
    const r = montarAtualizacaoCadastro(
      { cpf_cnpj: "529.982.247-25", whatsapp: "(65) 99999-0000", nascimento: "" },
      { telefones: [] },
      valido,
      hoje,
    );
    expect(r.erros).toEqual({});
    expect(r.payload).toEqual({ cpf_cnpj: "52998224725", whatsapp: "65999990000", telefones: ["65999990000"] });
  });

  it("mantém os telefones que já existiam", () => {
    const r = montarAtualizacaoCadastro({ whatsapp: "6533334444" }, { telefones: ["6532221111"] }, valido, hoje);
    expect(r.payload.telefones).toEqual(["6532221111"]);
  });

  it("aponta CPF, telefone e data inválidos", () => {
    const r = montarAtualizacaoCadastro(
      { cpf_cnpj: "111.111.111-11", whatsapp: "9999", nascimento: "2030-01-01" },
      {},
      valido,
      hoje,
    );
    expect(Object.keys(r.erros).sort()).toEqual(["cpf_cnpj", "nascimento", "whatsapp"]);
    expect(r.payload).toEqual({});
  });
  it("não pede data de nascimento de empresa (CNPJ)", () => {
    expect(faltasNoCadastro({ cpf_cnpj: "11222333000181", whatsapp: "65999990000" })).toEqual([]);
  });
});
