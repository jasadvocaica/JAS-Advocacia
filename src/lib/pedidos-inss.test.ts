import { describe, expect, it } from "vitest";
import { diasDesde, diasSemNovidade, faseDoTexto, tarefaDoAviso } from "./pedidos-inss";

describe("pedidos no INSS", () => {
  it("entende a fase escrita à mão", () => {
    expect(faseDoTexto("Análise INSS")).toBe("em_analise");
    expect(faseDoTexto("Recurso CRPS")).toBe("recurso");
    expect(faseDoTexto("recurso contra indeferimento")).toBe("recurso");
    expect(faseDoTexto("EXIGÊNCIA aberta")).toBe("exigencia");
    expect(faseDoTexto("Indeferido")).toBe("indeferido");
    expect(faseDoTexto("deferido")).toBe("deferido");
    expect(faseDoTexto("Perícia médica dia 10")).toBe("pericia");
    expect(faseDoTexto("qualquer coisa")).toBe("sem_fase");
    expect(faseDoTexto(null)).toBe("sem_fase");
  });
  it("conta dias pela novidade mais recente", () => {
    const hoje = new Date(2026, 11, 29, 20);
    expect(diasDesde("2026-12-01", hoje)).toBe(28);
    expect(diasSemNovidade(["2026-01-10", null, "2026-12-19T10:00:00Z"], hoje)).toBe(10);
    expect(diasSemNovidade([null], hoje)).toBeNull();
  });
  it("exigência vira prazo de 30 dias corridos, com meta antes e sem parar no recesso", () => {
    const t = tarefaDoAviso({ tipo: "exigencia", ciencia: "2026-12-15", nomeCliente: "Maria Sintética", detalhe: "Certidão atualizada" });
    expect(t.data_prazo_judicial).toBe("2027-01-14");
    expect(t.data_prazo_interno).toBe("2027-01-07");
    expect(t.titulo).toContain("Maria Sintética");
    expect(t.descricao).toContain("Certidão atualizada");
  });
});
