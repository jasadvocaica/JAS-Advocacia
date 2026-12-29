import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { gerarPlanilha, lerPlanilha } from "./planilha";
import { lerArquivoTabular, paraCsv } from "@/pages/importacao-exportacao/importar/csv-parser";
import { gerarModeloClientes } from "@/pages/importacao-exportacao/modelos-planilha";

// O jsdom não traz arrayBuffer nem text no Blob; o navegador traz.
const buf = (b: Blob) => new Promise<ArrayBuffer>((ok, falha) => {
  const r = new FileReader();
  r.onload = () => ok(r.result as ArrayBuffer);
  r.onerror = () => falha(r.error);
  r.readAsArrayBuffer(b);
});
Object.defineProperties(Blob.prototype, {
  arrayBuffer: { configurable: true, value() { return buf(this); } },
  text: { configurable: true, async value() { return new TextDecoder().decode(await buf(this)); } },
});
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
async function montar(sheet: string, extra: Record<string, string> = {}) {
  const z = new JSZip();
  z.file("xl/workbook.xml", `<workbook ${NS}><sheets><sheet name="A" sheetId="1"/></sheets></workbook>`);
  z.file("xl/worksheets/sheet1.xml", `<worksheet ${NS}><sheetData>${sheet}</sheetData></worksheet>`);
  Object.entries(extra).forEach(([k, v]) => z.file(k, v));
  return z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}

describe("planilhas", () => {
  it("escreve e lê de volta, com acento, símbolo e número", async () => {
    const b = await gerarPlanilha([{ nome: "Teste", linhas: [["Nome", "Valor"], ["José & <Cia>", 1234.5], [null, "=SOMA(A1)"]] }]);
    expect(await lerPlanilha(await buf(b))).toEqual([["Nome", "Valor"], ["José & <Cia>", "1234.5"], ["", "=SOMA(A1)"]]);
  });
  it("lê texto compartilhado, data e célula pulada", async () => {
    const d = await montar(
      `<row r="2"><c r="A2" t="s"><v>0</v></c><c r="C2" s="1"><v>46127</v></c><c r="D2" s="2"><v>46127</v></c><c r="E2" t="str"><f>1+1</f><v>ok</v></c></row>`,
      {
        "xl/sharedStrings.xml": `<sst ${NS}><si><r><t>Ma</t></r><r><t>ria</t></r><rPh><t>x</t></rPh></si></sst>`,
        "xl/styles.xml": `<styleSheet ${NS}><numFmts><numFmt numFmtId="170" formatCode="dd/mm/yyyy"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="170"/></cellXfs></styleSheet>`,
      },
    );
    expect(await lerPlanilha(d)).toEqual([[], ["Maria", "", "15/04/2026", "15/04/2026", "ok"]]);
  });
  it("recusa o que não é planilha e arquivo que cresce demais ao abrir", async () => {
    await expect(lerPlanilha(new TextEncoder().encode("texto"))).rejects.toThrow(/salve como \.xlsx/);
    const bomba = await montar(`<row r="1"><c r="A1" t="str"><v>${"a".repeat(61 * 1024 * 1024)}</v></c></row>`);
    expect(bomba.byteLength).toBeLessThan(1024 * 1024);
    await expect(lerPlanilha(bomba)).rejects.toThrow(/grande demais/);
  }, 30000);
  it("não deixa o arquivo mexer na estrutura do sistema", async () => {
    const b = await gerarPlanilha([{ nome: "X", linhas: [["__proto__", "nome", "c"], ["poluido", "Ana", "1"]] }]);
    const f = new File([await buf(b)], "x.xlsx");
    await lerArquivoTabular(f);
    expect(({} as Record<string, unknown>).poluido).toBeUndefined();
  });
  it("o modelo do sistema passa pelo importador, e o servidor recebe CSV", async () => {
    const f = new File([await buf(await gerarModeloClientes())], "modelo.xlsx");
    const lido = await lerArquivoTabular(f);
    expect(lido.headers[0]).toBe("nome");
    expect(lido.rows).toHaveLength(1);
    const csv = paraCsv(lido);
    expect(csv.name).toBe("modelo.csv");
    expect((await lerArquivoTabular(csv)).rows).toEqual(lido.rows);
  });
  it("cabeçalho vazio no meio não desloca os dados", async () => {
    const b = await gerarPlanilha([{ nome: "X", linhas: [["nome", "", "cpf", "email"], ["Ana", "lixo", "1", "a@b.co"]] }]);
    const r = await lerArquivoTabular(new File([await buf(b)], "x.xlsx"));
    expect(r.rows[0]).toEqual({ nome: "Ana", cpf: "1", email: "a@b.co" });
  });
  it("arquivo .xls antigo explica o que fazer", async () => {
    await expect(lerArquivoTabular(new File(["x"], "a.xls"))).rejects.toThrow(/salve como \.xlsx/);
  });
});
