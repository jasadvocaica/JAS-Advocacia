/**
 * Monta um arquivo CSV que o Excel em português abre direto (separador ";" e acentos certos)
 * e baixa no computador de quem clicou. Nada é enviado para fora do navegador.
 */
export interface ColunaCsv<T> {
  titulo: string;
  valor: (linha: T) => string | number | null | undefined;
}

function celula(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const texto = String(v);
  // Evita que o Excel trate o conteúdo como fórmula.
  const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto;
  return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

export function montarCsv<T>(linhas: T[], colunas: ColunaCsv<T>[]): string {
  const cabecalho = colunas.map((c) => celula(c.titulo)).join(";");
  const corpo = linhas.map((l) => colunas.map((c) => celula(c.valor(l))).join(";"));
  return "\uFEFF" + [cabecalho, ...corpo].join("\r\n");
}

export function baixarCsv(nomeArquivo: string, conteudo: string) {
  const blob = new Blob([conteudo], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
