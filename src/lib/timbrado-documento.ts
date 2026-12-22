import {
  Header,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Paragraph,
  TextWrappingType,
  VerticalPositionRelativeFrom,
} from "docx";
import type { TimbradoConfig } from "@/hooks/useTimbrado";

/**
 * Papel timbrado nas peças exportadas (Word e PDF).
 *
 * As margens chegam do editor em twips (1 cm = 567 twips) e as do timbrado
 * em milímetros. Folha A4: 210 × 297 mm.
 */

export const A4_LARGURA_MM = 210;
export const A4_ALTURA_MM = 297;

export const mmParaTwips = (mm: number) => Math.round((mm / 25.4) * 1440);
export const twipsParaMm = (tw: number) => (tw / 1440) * 25.4;

export interface MargensTwips {
  superior: number;
  inferior: number;
  esquerda: number;
  direita: number;
}

export interface MargensTimbrado {
  topo: number;
  base: number;
  esquerda?: number;
  direita?: number;
}

/** Margens finais: a maior entre a do editor e a reservada pelo timbrado. */
export function margensComTimbrado(
  base: MargensTwips,
  timbrado: MargensTimbrado | null,
): MargensTwips {
  if (!timbrado) return base;
  return {
    superior: Math.max(base.superior, mmParaTwips(timbrado.topo)),
    inferior: Math.max(base.inferior, mmParaTwips(timbrado.base)),
    esquerda: timbrado.esquerda
      ? Math.max(base.esquerda, mmParaTwips(timbrado.esquerda))
      : base.esquerda,
    direita: timbrado.direita
      ? Math.max(base.direita, mmParaTwips(timbrado.direita))
      : base.direita,
  };
}

/** O timbrado tem algo para desenhar? */
export function timbradoTemImagem(cfg: TimbradoConfig | null | undefined): boolean {
  if (!cfg?.ativo) return false;
  if (cfg.modo === "imagem_fundo") return !!cfg.paginaInteiraUrl;
  return !!(cfg.cabecalhoUrl || cfg.rodapeUrl || cfg.marcaDaguaUrl);
}

const attr = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * Imagens do timbrado para a janela de impressão (PDF). A página é impressa
 * com margem zero e as imagens ficam fixas na folha, então se repetem em
 * todas as páginas. As margens do texto ficam por conta do conteúdo.
 */
export function imagensTimbradoImpressao(cfg: TimbradoConfig | null): string {
  if (!cfg || !timbradoTemImagem(cfg)) return "";
  if (cfg.modo === "imagem_fundo") {
    return `<img class="timbrado-fundo" src="${attr(cfg.paginaInteiraUrl!)}" alt="" />`;
  }
  const partes: string[] = [];
  if (cfg.marcaDaguaUrl) {
    const largura = Math.min(cfg.marcaDaguaLarguraMm, A4_LARGURA_MM - 10);
    partes.push(
      `<img class="timbrado-marca" src="${attr(cfg.marcaDaguaUrl)}" alt="" style="width:${largura}mm;left:${(A4_LARGURA_MM - largura) / 2}mm;opacity:${cfg.marcaDaguaOpacidade}" />`,
    );
  }
  if (cfg.cabecalhoUrl) {
    partes.push(
      `<img class="timbrado-cabecalho" src="${attr(cfg.cabecalhoUrl)}" alt="" style="height:${cfg.cabecalhoAlturaMm}mm" />`,
    );
  }
  if (cfg.rodapeUrl) {
    partes.push(
      `<img class="timbrado-rodape" src="${attr(cfg.rodapeUrl)}" alt="" style="height:${cfg.rodapeAlturaMm}mm" />`,
    );
  }
  return partes.join("");
}

export const CSS_TIMBRADO_IMPRESSAO = `
  .timbrado-fundo, .timbrado-cabecalho, .timbrado-rodape, .timbrado-marca {
    position: fixed; z-index: 0; pointer-events: none;
  }
  .timbrado-fundo { top: 0; left: 0; width: ${A4_LARGURA_MM}mm; height: ${A4_ALTURA_MM}mm; }
  .timbrado-cabecalho { top: 0; left: 0; width: ${A4_LARGURA_MM}mm; object-fit: contain; }
  .timbrado-rodape { bottom: 0; left: 0; width: ${A4_LARGURA_MM}mm; object-fit: contain; }
  .timbrado-marca { top: ${A4_ALTURA_MM / 2}mm; transform: translateY(-50%); }
`;

// ---------- Word ----------

type FormatoImagem = "png" | "jpg";

function formatoDe(bytes: Uint8Array): FormatoImagem | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  return null;
}

async function baixarImagem(
  url: string,
): Promise<{ dados: Uint8Array; tipo: FormatoImagem } | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const dados = new Uint8Array(await res.arrayBuffer());
    const tipo = formatoDe(dados);
    return tipo ? { dados, tipo } : null;
  } catch {
    return null;
  }
}

const mmParaPx = (mm: number) => Math.round((mm / 25.4) * 96);
const mmParaEmu = (mm: number) => Math.round(mm * 36000);

function imagemNaFolha(
  img: { dados: Uint8Array; tipo: FormatoImagem },
  pos: { xMm: number; yMm: number; larguraMm: number; alturaMm: number },
): ImageRun {
  return new ImageRun({
    type: img.tipo,
    data: img.dados,
    transformation: { width: mmParaPx(pos.larguraMm), height: mmParaPx(pos.alturaMm) },
    floating: {
      horizontalPosition: {
        relative: HorizontalPositionRelativeFrom.PAGE,
        offset: mmParaEmu(pos.xMm),
      },
      verticalPosition: {
        relative: VerticalPositionRelativeFrom.PAGE,
        offset: mmParaEmu(pos.yMm),
      },
      behindDocument: true,
      allowOverlap: true,
      wrap: { type: TextWrappingType.NONE },
    },
  });
}

/**
 * Cabeçalho do Word com o timbrado: as imagens ficam atrás do texto e presas
 * à folha, então aparecem em todas as páginas. A marca-d'água não entra no
 * Word porque ele não guarda a transparência configurada.
 */
export async function cabecalhoTimbradoDocx(
  cfg: TimbradoConfig | null,
): Promise<Header | null> {
  if (!cfg || !timbradoTemImagem(cfg)) return null;
  const runs: ImageRun[] = [];
  if (cfg.modo === "imagem_fundo") {
    const fundo = await baixarImagem(cfg.paginaInteiraUrl!);
    if (fundo)
      runs.push(
        imagemNaFolha(fundo, { xMm: 0, yMm: 0, larguraMm: A4_LARGURA_MM, alturaMm: A4_ALTURA_MM }),
      );
  } else {
    const [cab, rod] = await Promise.all([
      cfg.cabecalhoUrl ? baixarImagem(cfg.cabecalhoUrl) : null,
      cfg.rodapeUrl ? baixarImagem(cfg.rodapeUrl) : null,
    ]);
    if (cab)
      runs.push(
        imagemNaFolha(cab, { xMm: 0, yMm: 0, larguraMm: A4_LARGURA_MM, alturaMm: cfg.cabecalhoAlturaMm }),
      );
    if (rod)
      runs.push(
        imagemNaFolha(rod, {
          xMm: 0,
          yMm: A4_ALTURA_MM - cfg.rodapeAlturaMm,
          larguraMm: A4_LARGURA_MM,
          alturaMm: cfg.rodapeAlturaMm,
        }),
      );
  }
  if (!runs.length) return null;
  return new Header({ children: [new Paragraph({ children: runs })] });
}
