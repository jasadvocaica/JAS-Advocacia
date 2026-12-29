/**
 * Leitura e escrita de planilhas .xlsx sem a biblioteca xlsx (SheetJS), que tem falha conhecida
 * e sem correção no npm. Um .xlsx é um zip com XML: aqui só abrimos o que o sistema usa,
 * que é o texto da primeira aba, com limite de tamanho. Fórmula, macro e objeto são ignorados.
 */
import JSZip from "jszip";

export type Celula = string | number | null | undefined;
export interface Aba { nome: string; linhas: Celula[][]; larguras?: number[] }

export const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const LIMITE_DESCOMPACTADO = 60 * 1024 * 1024;
const LIMITE_LINHAS = 50_000;
const LIMITE_COLUNAS = 300;

class PlanilhaErro extends Error {}

/** Lê uma parte do zip parando se ela passar do limite (arquivo feito para travar o navegador). */
function lerParte(zip: JSZip, caminho: string, orcamento: { resta: number }): Promise<string | null> {
  const parte = zip.file(caminho);
  if (!parte) return Promise.resolve(null);
  return new Promise((ok, falha) => {
    const pedacos: Uint8Array[] = [];
    // internalStream existe na biblioteca, mas não está nos tipos dela.
    const fluxo = (parte as unknown as {
      internalStream(t: "uint8array"): {
        on(e: "data", f: (d: Uint8Array) => void): void;
        on(e: "error", f: (x: Error) => void): void;
        on(e: "end", f: () => void): void;
        resume(): void; pause(): void;
      };
    }).internalStream("uint8array");
    let parou = false;
    fluxo.on("data", (d) => {
      if (parou) return;
      orcamento.resta -= d.length;
      if (orcamento.resta < 0) {
        parou = true;
        fluxo.pause();
        falha(new PlanilhaErro("Esta planilha é grande demais. Divida em arquivos menores."));
        return;
      }
      pedacos.push(d);
    });
    fluxo.on("error", falha);
    fluxo.on("end", () => {
      if (parou) return;
      const total = new Uint8Array(pedacos.reduce((n, p) => n + p.length, 0));
      let pos = 0;
      for (const p of pedacos) { total.set(p, pos); pos += p.length; }
      ok(new TextDecoder("utf-8").decode(total));
    });
    fluxo.resume();
  });
}

const abrirXml = (xml: string) => {
  // Nenhum .xlsx de verdade traz DOCTYPE.
  if (/<!DOCTYPE/i.test(xml.slice(0, 2000))) throw new PlanilhaErro("Não consegui ler esta planilha.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new PlanilhaErro("Não consegui ler esta planilha.");
  return doc;
};
const filhos = (el: Document | Element, nome: string) => Array.from(el.getElementsByTagNameNS("*", nome));

function textoRico(el: Element): string {
  return filhos(el, "t").filter((t) => t.parentElement?.localName !== "rPh").map((t) => t.textContent ?? "").join("");
}

function indiceDaColuna(ref: string): number {
  let n = 0;
  for (const c of ref) {
    const v = c.charCodeAt(0) - 64;
    if (v < 1 || v > 26) break;
    n = n * 26 + v;
  }
  return n - 1;
}

/** Número de série do Excel para dd/mm/aaaa. */
function dataDoExcel(serie: number, base1904: boolean): string {
  const d = new Date(Date.UTC(1899, 11, 30) + (Math.floor(serie) + (base1904 ? 1462 : 0)) * 86400000);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

function estilosDeData(xml: string | null): Set<number> {
  const r = new Set<number>();
  if (!xml) return r;
  const doc = abrirXml(xml);
  const proprios = new Set<number>();
  for (const f of filhos(doc, "numFmt")) {
    const codigo = (f.getAttribute("formatCode") ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
    if (/[dy]/i.test(codigo)) proprios.add(Number(f.getAttribute("numFmtId")));
  }
  const xfs = filhos(doc, "cellXfs")[0];
  if (xfs) filhos(xfs, "xf").forEach((x, i) => {
    const id = Number(x.getAttribute("numFmtId"));
    if ((id >= 14 && id <= 17) || id === 22 || proprios.has(id)) r.add(i);
  });
  return r;
}

/** Devolve a primeira aba como matriz de textos. Datas saem em dd/mm/aaaa. */
export async function lerPlanilha(dados: ArrayBuffer | Uint8Array): Promise<string[][]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(dados);
  } catch {
    throw new PlanilhaErro("Não consegui abrir este arquivo. No Excel, salve como .xlsx ou .csv e tente de novo.");
  }
  const orcamento = { resta: LIMITE_DESCOMPACTADO };
  const livro = await lerParte(zip, "xl/workbook.xml", orcamento);
  if (!livro) throw new PlanilhaErro("Este arquivo não é uma planilha .xlsx.");
  const docLivro = abrirXml(livro);
  const base1904 = ["1", "true"].includes(filhos(docLivro, "workbookPr")[0]?.getAttribute("date1904") ?? "");

  const primeira = filhos(docLivro, "sheet")[0];
  const rid = primeira
    ? Array.from(primeira.attributes).find((a) => a.localName === "id" && a.name !== "sheetId")?.value
    : undefined;
  let caminho = "xl/worksheets/sheet1.xml";
  const relacoes = await lerParte(zip, "xl/_rels/workbook.xml.rels", orcamento);
  if (rid && relacoes) {
    const alvo = filhos(abrirXml(relacoes), "Relationship").find((x) => x.getAttribute("Id") === rid)?.getAttribute("Target");
    if (alvo) caminho = alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo.replace(/^\.\//, "")}`;
  }

  const compartilhados = await lerParte(zip, "xl/sharedStrings.xml", orcamento);
  const textos = compartilhados ? filhos(abrirXml(compartilhados), "si").map(textoRico) : [];
  const datas = estilosDeData(await lerParte(zip, "xl/styles.xml", orcamento));
  const aba = await lerParte(zip, caminho, orcamento);
  if (!aba) throw new PlanilhaErro("Esta planilha está sem a primeira aba.");

  const matriz: string[][] = [];
  let proxima = 0;
  for (const linha of filhos(abrirXml(aba), "row")) {
    const r = Number(linha.getAttribute("r"));
    const indice = Number.isInteger(r) && r > 0 ? r - 1 : proxima;
    if (indice >= LIMITE_LINHAS) throw new PlanilhaErro(`Esta planilha passa de ${LIMITE_LINHAS.toLocaleString("pt-BR")} linhas. Divida em arquivos menores.`);
    proxima = indice + 1;
    const saida: string[] = [];
    for (const c of filhos(linha, "c")) {
      const ref = c.getAttribute("r");
      const col = ref ? indiceDaColuna(ref) : saida.length;
      if (col < 0 || col >= LIMITE_COLUNAS) continue;
      const tipo = c.getAttribute("t");
      const v = filhos(c, "v")[0]?.textContent ?? "";
      let texto = "";
      if (tipo === "s") texto = textos[Number(v)] ?? "";
      else if (tipo === "inlineStr") texto = textoRico(c);
      else if (tipo === "b") texto = v === "1" ? "sim" : "não";
      else if (tipo === "e") texto = "";
      else if (tipo === "d") texto = /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10).split("-").reverse().join("/") : v;
      else if (tipo === "str") texto = v;
      else if (v !== "") {
        const n = Number(v);
        texto = datas.has(Number(c.getAttribute("s"))) && n >= 1 ? dataDoExcel(n, base1904) : Number.isFinite(n) ? String(n) : v;
      }
      while (saida.length < col) saida.push("");
      saida[col] = texto;
    }
    while (matriz.length < indice) matriz.push([]);
    matriz[indice] = saida;
  }
  return matriz;
}

// ---------- escrita ----------
const xmlSeguro = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function letraDaColuna(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function xmlDaAba(aba: Aba): string {
  const colunas = aba.larguras?.length
    ? `<cols>${aba.larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const linhas = aba.linhas.map((linha, r) => {
    const cels = linha.map((v, c) => {
      if (v === null || v === undefined || v === "") return "";
      const ref = `${letraDaColuna(c)}${r + 1}`;
      return typeof v === "number" && Number.isFinite(v)
        ? `<c r="${ref}"><v>${v}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlSeguro(String(v))}</t></is></c>`;
    }).join("");
    return `<row r="${r + 1}">${cels}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${colunas}<sheetData>${linhas}</sheetData></worksheet>`;
}

/** Texto sempre vai como texto: um "=..." digitado por alguém nunca vira fórmula. */
export async function gerarPlanilha(abas: Aba[]): Promise<Blob> {
  const cab = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const ct = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `${cab}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.worksheet+xml"/>`).join("")}</Types>`);
  zip.file("_rels/.rels", `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `${cab}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${abas.map((a, i) => `<sheet name="${xmlSeguro(a.nome.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`);
  abas.forEach((a, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, xmlDaAba(a)));
  const dados = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
  return new Blob([dados], { type: MIME_XLSX });
}

export function baixarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
