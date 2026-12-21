import { describe, expect, it } from "vitest";
import { agruparTarefasPorProcesso, tituloSemNumero } from "./agrupar-tarefas";

describe("agruparTarefasPorProcesso", () => {
  const cnj = (n: string) => ({ numero_cnj: n });

  it("junta as triagens repetidas do mesmo processo", () => {
    const grupos = agruparTarefasPorProcesso([
      { id: "1", titulo: "Triar publicação DJEN — 10339906820268110002", processo: cnj("10339906820268110002") },
      { id: "2", titulo: "Triar publicação DJEN — 31649748720268190001", processo: cnj("31649748720268190001") },
      { id: "3", titulo: "Triar publicação DJEN — 10339906820268110002", processo: [cnj("10339906820268110002")] },
    ]);
    expect(grupos).toHaveLength(2);
    expect(grupos[0].itens.map((t) => t.id)).toEqual(["1", "3"]);
    expect(grupos[0].tituloBase).toBe("Triar publicação DJEN");
  });

  it("não junta tarefas sem processo nem tarefas diferentes", () => {
    const grupos = agruparTarefasPorProcesso([
      { id: "1", titulo: "Ligar para cliente" },
      { id: "2", titulo: "Ligar para cliente" },
      { id: "3", titulo: "Protocolar petição", processo: cnj("10339906820268110002") },
      { id: "4", titulo: "Triar publicação DJEN — 10339906820268110002", processo: cnj("10339906820268110002") },
    ]);
    expect(grupos).toHaveLength(4);
  });

  it("tira o número do fim do título", () => {
    expect(tituloSemNumero("Triar publicação DJEN — 1033990-68.2026.8.11.0002")).toBe("Triar publicação DJEN");
    expect(tituloSemNumero("Protocolar petição")).toBe("Protocolar petição");
  });
});
