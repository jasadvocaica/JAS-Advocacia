/**
 * Link que abre a busca do Google Drive pelo nome do cliente, para achar a pasta dele
 * sem sair da ficha. Não guarda nada no sistema: a busca roda na conta do Drive de quem clicar.
 */
export function linkBuscaPastaDrive(nome: string | null | undefined): string | null {
  const limpo = (nome ?? "").replace(/["\s]+/g, " ").trim();
  if (!limpo) return null;
  return `https://drive.google.com/drive/search?q=${encodeURIComponent(`"${limpo}"`)}`;
}
