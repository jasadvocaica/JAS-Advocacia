import { describe, expect, it } from "vitest";
import { montarCsv } from "./exportar-csv";

describe("montarCsv", () => {
  const colunas = [
    { titulo: "Nome", valor: (l: { nome: string; obs?: string | null }) => l.nome },
    { titulo: "Obs", valor: (l: { nome: string; obs?: string | null }) => l.obs },
  ];

  it("usa ponto e vírgula, marca de acentos e escapa aspas e quebras", () => {
    const csv = montarCsv([{ nome: "José; Silva", obs: 'disse "oi"\nok' }, { nome: "Ana", obs: null }], colunas);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Nome;Obs",
      '"José; Silva";"disse ""oi""\nok"',
      "Ana;",
    ]);
  });

  it("não deixa o Excel rodar fórmulas", () => {
    const csv = montarCsv([{ nome: "=SOMA(A1)" }], colunas);
    expect(csv.split("\r\n")[1]).toBe("'=SOMA(A1);");
  });
});
