import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BASES_CALCULO_EXITO, BASE_CALCULO_EXITO_PADRAO, FORMAS_PAGAMENTO, FORMAS_REPASSE, TIPOS_PAGAMENTO, opcaoValida } from "./opcoes-financeiro";

const pasta = join(process.cwd(), "supabase/migrations");
const sql = readdirSync(pasta).sort().map((f) => readFileSync(join(pasta, f), "utf8")).join("\n");

/** Valores aceitos pelo banco na última definição do check daquela coluna. */
function aceitos(coluna: string): string[] {
  const achados = [...sql.matchAll(new RegExp(`\\b${coluna}\\s+IN\\s*\\(([^)]*)\\)`, "gi"))];
  return achados.flatMap((a) => [...a[1].matchAll(/'([^']+)'/g)].map((v) => v[1]));
}

describe("opções do financeiro", () => {
  it.each([
    ["base_calculo_exito", BASES_CALCULO_EXITO],
    ["forma_pagamento", FORMAS_PAGAMENTO],
    ["tipo_pagamento", TIPOS_PAGAMENTO],
    ["forma_repasse", FORMAS_REPASSE],
  ])("toda opção de %s é aceita pelo banco", (coluna, opcoes) => {
    const validos = aceitos(coluna);
    expect(validos.length).toBeGreaterThan(0);
    for (const o of opcoes) expect(validos).toContain(o.value);
  });
  it("troca opção antiga guardada em rascunho pelo padrão", () => {
    expect(opcaoValida(BASES_CALCULO_EXITO, "valor_recebido", BASE_CALCULO_EXITO_PADRAO)).toBe("proveito_economico");
    expect(opcaoValida(FORMAS_PAGAMENTO, "boleto", "pix")).toBe("boleto");
  });
});
