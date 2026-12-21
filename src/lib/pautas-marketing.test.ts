import { describe, expect, it } from "vitest";
import { ehPautaMarketing } from "./pautas-marketing";

describe("ehPautaMarketing", () => {
  it("reconhece as tarefas criadas pelo marketing", () => {
    expect(ehPautaMarketing("Marketing · aprovar pauta: Gestante no trabalho")).toBe(true);
    expect(ehPautaMarketing("Marketing · executar publicação")).toBe(true);
    expect(ehPautaMarketing("[CONCLUÍDO] Marketing · aprovar pauta: X")).toBe(true);
  });

  it("não confunde tarefas jurídicas", () => {
    expect(ehPautaMarketing("Triar publicação DJEN — 10339906820268110002")).toBe(false);
    expect(ehPautaMarketing("Petição sobre marketing abusivo")).toBe(false);
    expect(ehPautaMarketing(null)).toBe(false);
  });
});
