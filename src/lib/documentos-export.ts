import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  PageOrientation,
} from "docx";
import { saveAs } from "file-saver";

interface ExportarDocxOpcoes {
  titulo: string;
  htmlConteudo: string;
  fonte?: string;
  tamanhoFonte?: number; // pt
  margemSuperior?: number; // twips
  margemInferior?: number;
  margemEsquerda?: number;
  margemDireita?: number;
  espacamento?: number; // line spacing multiplier
}

/**
 * Converte HTML do TipTap em parágrafos docx.
 * Implementação simples: extrai blocos (p, h1-3, li) e mantém negrito/itálico/sublinhado/alinhamento.
 */
function htmlParaParagrafos(
  html: string,
  fonte: string,
  tamanhoFonte: number,
  espacamento: number,
): Paragraph[] {
  const container = document.createElement("div");
  container.innerHTML = html || "<p></p>";

  const paragrafos: Paragraph[] = [];
  const halfPoints = tamanhoFonte * 2;

  const extrairRuns = (node: Element, tamanhoBase?: number): TextRun[] => {
    const runs: TextRun[] = [];
    const walk = (
      n: Node,
      ctx: {
        bold?: boolean;
        italic?: boolean;
        underline?: boolean;
        strike?: boolean;
        font?: string;
        size?: number;
        color?: string;
        superScript?: boolean;
        subScript?: boolean;
      },
    ) => {
      if (n.nodeType === Node.TEXT_NODE) {
        const text = n.textContent ?? "";
        if (text) {
          runs.push(
            new TextRun({
              text,
              bold: ctx.bold,
              italics: ctx.italic,
              underline: ctx.underline ? {} : undefined,
              strike: ctx.strike,
              font: ctx.font ?? fonte,
              size: ctx.size ?? halfPoints,
              color: ctx.color,
              superScript: ctx.superScript,
              subScript: ctx.subScript,
            }),
          );
        }
        return;
      }
      if (n.nodeType !== Node.ELEMENT_NODE) return;
      const el = n as HTMLElement;
      const tag = el.tagName.toLowerCase();
      const novoCtx = { ...ctx };
      if (tag === "strong" || tag === "b") novoCtx.bold = true;
      if (tag === "em" || tag === "i") novoCtx.italic = true;
      if (tag === "u") novoCtx.underline = true;
      if (["s", "strike", "del"].includes(tag)) novoCtx.strike = true;
      if (tag === "sup") novoCtx.superScript = true;
      if (tag === "sub") novoCtx.subScript = true;
      if (el.style.fontFamily)
        novoCtx.font = el.style.fontFamily
          .split(",")[0]
          .replace(/["']/g, "")
          .trim();
      const size = parseFloat(el.style.fontSize);
      if (Number.isFinite(size) && size > 0)
        novoCtx.size = Math.round(
          size * (el.style.fontSize.endsWith("px") ? 1.5 : 2),
        );
      const rgb = el.style.color.match(
        /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/,
      );
      if (rgb)
        novoCtx.color = rgb
          .slice(1)
          .map((c) => Number(c).toString(16).padStart(2, "0"))
          .join("");
      if (tag === "br") {
        runs.push(
          new TextRun({ text: "", break: 1, font: fonte, size: halfPoints }),
        );
        return;
      }
      el.childNodes.forEach((c) => walk(c, novoCtx));
    };
    node.childNodes.forEach((c) => walk(c, tamanhoBase ? { size: tamanhoBase } : {}));
    return runs;
  };

  const alinhamentoDe = (el: HTMLElement) => {
    const ta = el.style.textAlign || el.getAttribute("data-text-align");
    switch (ta) {
      case "center":
        return AlignmentType.CENTER;
      case "right":
        return AlignmentType.RIGHT;
      case "justify":
        return AlignmentType.JUSTIFIED;
      default:
        return ["P", "DIV"].includes(el.tagName)
          ? AlignmentType.JUSTIFIED
          : AlignmentType.LEFT;
    }
  };

  const processar = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (["p", "div"].includes(tag)) {
      const runs = extrairRuns(el);
      paragrafos.push(
        new Paragraph({
          children: runs.length
            ? runs
            : [new TextRun({ text: "", font: fonte, size: halfPoints })],
          alignment: alinhamentoDe(el as HTMLElement),
          indent: {
            firstLine: ["center", "right"].includes(
              (el as HTMLElement).style.textAlign,
            )
              ? 0
              : 709,
          },
          spacing: { line: Math.round(espacamento * 240) },
        }),
      );
    } else if (tag === "blockquote") {
      // Citação no padrão forense: recuo de 4 cm, fonte menor, espaço simples.
      const blocos = Array.from(el.children).filter((c) =>
        ["p", "div"].includes(c.tagName.toLowerCase()),
      );
      (blocos.length ? blocos : [el]).forEach((b) => {
        const runs = extrairRuns(b, Math.max(halfPoints - 4, 16));
        if (!runs.length) return;
        paragrafos.push(
          new Paragraph({
            children: runs,
            alignment: AlignmentType.JUSTIFIED,
            indent: { left: 2268 },
            spacing: { line: 240, after: 120 },
          }),
        );
      });
    } else if (tag === "h1" || tag === "h2" || tag === "h3") {
      const level =
        tag === "h1"
          ? HeadingLevel.HEADING_1
          : tag === "h2"
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      paragrafos.push(
        new Paragraph({
          heading: level,
          children: extrairRuns(el),
          alignment: alinhamentoDe(el as HTMLElement),
          spacing: { line: Math.round(espacamento * 240) },
        }),
      );
    } else if (tag === "ul" || tag === "ol") {
      el.querySelectorAll(":scope > li").forEach((li) => {
        paragrafos.push(
          new Paragraph({
            children: extrairRuns(li),
            bullet: tag === "ul" ? { level: 0 } : undefined,
            numbering:
              tag === "ol" ? { reference: "lista-num", level: 0 } : undefined,
            alignment: alinhamentoDe(li as HTMLElement),
            spacing: { line: Math.round(espacamento * 240) },
          }),
        );
      });
    } else {
      const runs = extrairRuns(el);
      if (runs.length) {
        paragrafos.push(
          new Paragraph({
            children: runs,
            alignment: alinhamentoDe(el as HTMLElement),
            spacing: { line: Math.round(espacamento * 240) },
          }),
        );
      }
    }
  };

  Array.from(container.children).forEach(processar);
  if (!paragrafos.length) {
    paragrafos.push(
      new Paragraph({
        children: [new TextRun({ text: "", font: fonte, size: halfPoints })],
      }),
    );
  }
  return paragrafos;
}

export async function exportarDocx(opcoes: ExportarDocxOpcoes): Promise<void> {
  const fonte = opcoes.fonte || "Bookman Old Style";
  const tamanhoFonte = opcoes.tamanhoFonte || 12;
  const espacamento = opcoes.espacamento || 1.5;

  // Papel timbrado (Configurações → Escritório), carregado sob demanda.
  const { obterMargensTimbrado } = await import("./timbrado-pdf");
  const { cabecalhoTimbradoDocx, margensComTimbrado } = await import("./timbrado-documento");
  const timbrado = await obterMargensTimbrado().catch(() => null);
  const cabecalhoTimbrado = await cabecalhoTimbradoDocx(timbrado?.cfg ?? null).catch(() => null);
  const margens = margensComTimbrado(
    {
      superior: opcoes.margemSuperior ?? 1440,
      inferior: opcoes.margemInferior ?? 1440,
      esquerda: opcoes.margemEsquerda ?? 1800,
      direita: opcoes.margemDireita ?? 1080,
    },
    cabecalhoTimbrado ? timbrado : null,
  );

  const doc = new Document({
    creator: "Juliana Araujo Advocacia",
    title: opcoes.titulo,
    styles: {
      default: {
        document: { run: { font: fonte, size: tamanhoFonte * 2 } },
      },
    },
    numbering: {
      config: [
        {
          reference: "lista-num",
          levels: [
            {
              level: 0,
              format: "decimal" as const,
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: margens.superior,
              bottom: margens.inferior,
              left: margens.esquerda,
              right: margens.direita,
              header: 0,
              footer: 0,
            },
          },
        },
        ...(cabecalhoTimbrado ? { headers: { default: cabecalhoTimbrado } } : {}),
        children: htmlParaParagrafos(
          opcoes.htmlConteudo,
          fonte,
          tamanhoFonte,
          espacamento,
        ),
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const nomeArquivo = `${
    opcoes.titulo
      .replace(/[^a-z0-9\s_-]/gi, "")
      .trim()
      .replace(/\s+/g, "_") || "documento"
  }.docx`;
  saveAs(blob, nomeArquivo);
}

/**
 * Imprime o conteúdo HTML em uma janela nova com formatação A4 — usuário pode salvar como PDF.
 * Aplica automaticamente o papel timbrado configurado em
 * Configurações → Escritório, se estiver ativo.
 */
export async function imprimirParaPDF(opcoes: {
  titulo: string;
  htmlConteudo: string;
  fonte?: string;
  tamanhoFonte?: number;
  margemSuperior?: number;
  margemInferior?: number;
  margemEsquerda?: number;
  margemDireita?: number;
  espacamento?: number;
}): Promise<void> {
  const fonte = opcoes.fonte || "Bookman Old Style";
  const tamanhoFonte = opcoes.tamanhoFonte || 12;
  const espacamento = opcoes.espacamento || 1.5;
  // Papel timbrado (Configurações → Escritório), carregado sob demanda.
  const { obterMargensTimbrado } = await import("./timbrado-pdf");
  const { imagensTimbradoImpressao, margensComTimbrado, twipsParaMm, CSS_TIMBRADO_IMPRESSAO } =
    await import("./timbrado-documento");
  const timbrado = await obterMargensTimbrado().catch(() => null);
  const imagensTimbrado = imagensTimbradoImpressao(timbrado?.cfg ?? null);
  const m = margensComTimbrado(
    {
      superior: opcoes.margemSuperior ?? 1440,
      inferior: opcoes.margemInferior ?? 1440,
      esquerda: opcoes.margemEsquerda ?? 1800,
      direita: opcoes.margemDireita ?? 1080,
    },
    imagensTimbrado ? timbrado : null,
  );
  const mm = (tw: number) => `${twipsParaMm(tw).toFixed(1)}mm`;

  const w = window.open("", "_blank", "width=900,height=900");
  if (!w)
    throw new Error(
      "Permita a abertura da janela de impressão para exportar o PDF.",
    );
  const tituloSeguro = opcoes.titulo
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  // A folha é impressa sem margem para o timbrado ocupar a página toda.
  // As margens do texto se repetem em cada página pelo cabeçalho e rodapé
  // vazios da tabela (thead/tfoot), e as laterais pelo recuo do corpo.
  w.document
    .write(`<!doctype html><html><head><meta charset="utf-8"><title>${tituloSeguro}</title>
    <style>
      @page { size: A4; margin: 0; }
      html, body { margin: 0; padding: 0; }
      body { font-family: ${fonte}, serif; font-size: ${tamanhoFonte}pt; line-height: ${espacamento}; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      table.folha { width: 100%; border-collapse: collapse; position: relative; z-index: 1; }
      table.folha td { padding: 0 ${mm(m.direita)} 0 ${mm(m.esquerda)}; vertical-align: top; }
      thead.margem td { height: ${mm(m.superior)}; padding: 0; }
      tfoot.margem td { height: ${mm(m.inferior)}; padding: 0; }
      h1, h2, h3 { font-family: inherit; font-size: inherit; font-weight: bold; margin: 1em 0 0.5em; }
      mark[data-variavel] { background:#FFF3CD; color:#856404; padding:0 4px; border-radius:3px; }
      p { margin: 0 0 0.6em; text-align: justify; text-indent: 1.25cm; }
      p[style*="text-align: center"], p[style*="text-align: right"] { text-indent: 0; }
      ul, ol { padding-left: 2em; }
      blockquote { margin: 0.6em 0 0.8em 4cm; font-size: ${Math.max(tamanhoFonte - 2, 8)}pt; line-height: 1; text-align: justify; }
      blockquote p { text-indent: 0; margin: 0 0 0.4em; }
      ${CSS_TIMBRADO_IMPRESSAO}
    </style>
  </head><body>${imagensTimbrado}<table class="folha"><thead class="margem"><tr><td></td></tr></thead><tfoot class="margem"><tr><td></td></tr></tfoot><tbody><tr><td><main>${opcoes.htmlConteudo}</main></td></tr></tbody></table></body></html>`);
  w.document.close();
  // Aguarda as imagens do timbrado carregarem (até 8 s) antes de imprimir.
  const imagens = Array.from(w.document.images);
  const carregadas = Promise.all(
    imagens.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((ok) => {
            img.onload = () => ok();
            img.onerror = () => ok();
          }),
    ),
  );
  await Promise.race([carregadas, new Promise((ok) => setTimeout(ok, 8000))]);
  setTimeout(() => {
    w.focus();
    w.print();
  }, 200);
}
