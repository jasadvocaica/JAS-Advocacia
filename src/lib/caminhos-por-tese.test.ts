import { describe, expect, it } from "vitest";
import { CAMINHOS, ESQUELETOS, htmlDoEsqueleto, temTextoPorEscrever } from "./caminhos-por-tese";
import { extrairVariaveis, listarVariaveisPadrao } from "./documentos-variaveis";
import { teseDoTexto } from "./teses";

describe("caminhos e modelos por tese", () => {
  it("o nome do caminho é reconhecido pela tese, para a sugestão automática funcionar", () => {
    for (const c of CAMINHOS) expect(teseDoTexto(c.nome)).toBe(c.tese);
  });
  it("nenhum caminho pede senha do cliente nem cria prazo da lei", () => {
    const tudo = JSON.stringify(CAMINHOS);
    expect(tudo).toContain("Nunca peça a senha");
    expect(tudo).not.toMatch(/prazo_fatal|prazo_processual/);
  });
  it("os modelos só usam campos que o sistema preenche", () => {
    const existentes = new Set(listarVariaveisPadrao());
    for (const e of ESQUELETOS) {
      const html = htmlDoEsqueleto(e);
      expect(temTextoPorEscrever(html)).toBe(true);
      for (const v of extrairVariaveis(html)) expect(existentes.has(v), v).toBe(true);
    }
  });
});
