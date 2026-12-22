import { describe, it, expect } from "vitest";
import {
  margensComTimbrado,
  mmParaTwips,
  imagensTimbradoImpressao,
  timbradoTemImagem,
} from "./timbrado-documento";
import type { TimbradoConfig } from "@/hooks/useTimbrado";

const base: TimbradoConfig = {
  ativo: true,
  modo: "cabecalho_rodape",
  cabecalhoUrl: null,
  cabecalhoAlturaMm: 30,
  rodapeUrl: null,
  rodapeAlturaMm: 20,
  marcaDaguaUrl: null,
  marcaDaguaLarguraMm: 120,
  marcaDaguaOpacidade: 0.12,
  paginaInteiraUrl: null,
  paginaInteiraMargemTopoMm: 40,
  paginaInteiraMargemBaseMm: 30,
  paginaInteiraMargemEsqMm: 25,
  paginaInteiraMargemDirMm: 25,
};

describe("margensComTimbrado", () => {
  const editor = { superior: 1701, inferior: 1134, esquerda: 1701, direita: 1134 };

  it("converte milímetros em twips do jeito certo", () => {
    expect(mmParaTwips(10)).toBe(567);
    expect(mmParaTwips(40)).toBe(2268);
  });

  it("usa a maior margem entre o editor e o timbrado", () => {
    const m = margensComTimbrado(editor, { topo: 40, base: 30, esquerda: 25, direita: 25 });
    expect(m).toEqual({ superior: 2268, inferior: 1701, esquerda: 1701, direita: 1417 });
  });

  it("sem timbrado, fica a margem do editor", () => {
    expect(margensComTimbrado(editor, null)).toEqual(editor);
  });
});

describe("imagens do timbrado na impressão", () => {
  it("inativo ou sem imagem não desenha nada", () => {
    expect(timbradoTemImagem({ ...base, ativo: false, cabecalhoUrl: "https://x/a.png" })).toBe(false);
    expect(imagensTimbradoImpressao(base)).toBe("");
  });

  it("página inteira vira fundo da folha", () => {
    const html = imagensTimbradoImpressao({
      ...base,
      modo: "imagem_fundo",
      paginaInteiraUrl: "https://x/fundo.png",
    });
    expect(html).toContain('class="timbrado-fundo"');
    expect(html).toContain("https://x/fundo.png");
  });

  it("cabeçalho, rodapé e marca-d'água saem com tamanho e opacidade", () => {
    const html = imagensTimbradoImpressao({
      ...base,
      cabecalhoUrl: "https://x/cab.png",
      rodapeUrl: "https://x/rod.png",
      marcaDaguaUrl: "https://x/marca.png",
    });
    expect(html).toContain("height:30mm");
    expect(html).toContain("height:20mm");
    expect(html).toContain("opacity:0.12");
    expect(html).toContain("left:45mm");
  });

  it("escapa aspas no endereço da imagem", () => {
    const html = imagensTimbradoImpressao({ ...base, cabecalhoUrl: 'https://x/a".png' });
    expect(html).toContain("&quot;");
    expect(html).not.toContain('a".png');
  });
});

describe("timbrado no Word", () => {
  it("põe a imagem atrás do texto, presa à folha, no cabeçalho", async () => {
    const { cabecalhoTimbradoDocx } = await import("./timbrado-documento");
    const { Document, Packer, Paragraph } = await import("docx");
    const JSZip = (await import("jszip")).default;
    // PNG 1×1 válido.
    const png = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      ),
      (c) => c.charCodeAt(0),
    );
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(png, { status: 200 })) as typeof fetch;
    try {
      const header = await cabecalhoTimbradoDocx({
        ...base,
        modo: "imagem_fundo",
        paginaInteiraUrl: "https://x/fundo.png",
      });
      expect(header).not.toBeNull();
      const doc = new Document({
        sections: [{ headers: { default: header! }, children: [new Paragraph("Teste")] }],
      });
      const zip = await JSZip.loadAsync(await Packer.toBuffer(doc));
      const nomes = Object.keys(zip.files).filter((n) => /word\/header\d*\.xml$/.test(n));
      const xml = (await Promise.all(nomes.map((n) => zip.file(n)!.async("string")))).join("");
      expect(xml).toContain('behindDoc="1"');
      expect(xml).toContain('relativeFrom="page"');
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });

  it("sem imagem, não cria cabeçalho", async () => {
    const { cabecalhoTimbradoDocx } = await import("./timbrado-documento");
    expect(await cabecalhoTimbradoDocx(base)).toBeNull();
  });
});
