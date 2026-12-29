import { describe, expect, it } from "vitest";
import { resumoPorTese, teseDoTexto } from "./teses";

describe("teses", () => {
  it("reconhece jeitos diferentes de escrever", () => {
    expect(teseDoTexto("Salário-Maternidade rural")).toBe("maternidade");
    expect(teseDoTexto("AUXÍLIO ACIDENTE")).toBe("acidente");
    expect(teseDoTexto("BPC/LOAS")).toBe("bpc");
    expect(teseDoTexto("Aposentadoria por invalidez")).toBe("incapacidade");
    expect(teseDoTexto("Aposentadoria por idade")).toBe("aposentadoria");
    expect(teseDoTexto("Revisão de aposentadoria")).toBe("revisao");
    expect(teseDoTexto("Ação de cobrança")).toBe("outra");
    expect(teseDoTexto(null, "")).toBe("sem_tese");
  });
  it("soma por tese e desconta o parceiro", () => {
    const c = (id: string, tipo_acao: string | null, data_assinatura: string | null = "2026-01-01") =>
      ({ id, data_assinatura, criado_em: "2026-01-01", status: "ativo", processo: tipo_acao ? { tipo_acao, area_direito: null } : null });
    const r = resumoPorTese(
      [c("a", "Salário-maternidade"), c("b", "salario maternidade"), c("d", null)],
      [{ contrato_id: "a", valor_recebido: 1000.1, data_pagamento: "2026-03-02" }, { contrato_id: "a", valor_recebido: 0.2, data_pagamento: "2026-01-31" }],
      [{ contrato_id: "a", valor_repasse: 300, status: "pendente" }, { contrato_id: "a", valor_repasse: 99, status: "cancelado" }],
      [{ contrato_id: "b", valor: 200, status: "pendente", data_vencimento: "2026-02-01" }, { contrato_id: "b", valor: 50, status: "pago", data_vencimento: "2026-01-01" }, { contrato_id: "b", valor: 70, status: "pendente", data_vencimento: "2027-02-01" }],
      "2026-12-29",
    );
    expect(r[0]).toEqual({ tese: "maternidade", contratos: 2, recebido: 1000.3, repasses: 300, fica: 700.3, aReceber: 270, atrasado: 200, porContrato: 350.15, diasAteReceber: 30 });
    expect(r[1]).toMatchObject({ tese: "sem_tese", contratos: 1, recebido: 0, diasAteReceber: null });
  });
});
