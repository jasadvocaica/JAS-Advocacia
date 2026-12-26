// O DJEN compara o número da OAB como texto: "34182", "34182O", "34182/O"
// e "34182/O-A" são buscas diferentes e cada uma devolve só as publicações
// gravadas com aquela grafia. Por isso a busca por OAB consulta todas.
export function variantesNumeroOab(valor: string): string[] {
  const num = (valor ?? "").replace(/\D/g, "");
  if (!num) return [];
  return [num, `${num}O`, `${num}/O`, `${num}/O-A`];
}
