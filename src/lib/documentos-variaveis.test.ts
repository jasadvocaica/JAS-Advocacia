import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { estadoCivilTexto, qualificacaoCompleta, GRUPOS_VARIAVEIS, listarVariaveisPadrao } from "./documentos-variaveis";

describe("estadoCivilTexto", () => {
  it("troca o código pelo texto da petição", () => {
    expect(estadoCivilTexto("casado")).toBe("casado(a)");
    expect(estadoCivilTexto("uniao_estavel")).toBe("em união estável");
    expect(estadoCivilTexto(null)).toBe("");
  });
});

describe("qualificacaoCompleta", () => {
  it("monta só com o que está preenchido", () => {
    const q = qualificacaoCompleta({
      nome: "MARIA TESTE",
      estado_civil: "casado",
      profissao: "Motorista",
      rg: "123456",
      rg_orgao_emissor: "SSP/MT",
      cpf_cnpj: "52998224725",
    });
    expect(q).toBe(
      "MARIA TESTE, casado(a), motorista, portador(a) do RG nº 123456 SSP/MT, inscrito(a) no CPF sob o nº 529.982.247-25",
    );
  });

  it("pula o que falta", () => {
    expect(qualificacaoCompleta({ nome: "JOÃO TESTE" })).toBe("JOÃO TESTE");
    expect(qualificacaoCompleta(null)).toBe("");
  });

  it("trata CNPJ como empresa", () => {
    expect(qualificacaoCompleta({ nome: "EMPRESA TESTE LTDA", cpf_cnpj: "11222333000181" })).toContain(
      "inscrita no CNPJ sob o nº 11.222.333/0001-81",
    );
  });
});

describe("GRUPOS_VARIAVEIS", () => {
  it("toda variável do menu existe e toda variável aparece no menu", () => {
    const doMenu = Object.values(GRUPOS_VARIAVEIS).flat().sort();
    expect(doMenu).toEqual([...listarVariaveisPadrao()].sort());
  });
});
