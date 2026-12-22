// Agrupa cadastros de clientes com nomes parecidos (não idênticos) para conferência manual.
// Nada aqui unifica ou apaga cadastros: só aponta grupos para a equipe abrir as fichas.
import { onlyDigits } from "@/lib/format";
import { normalizarNomeCliente } from "@/lib/validacoes-cadastro-cliente";

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

export interface ClienteParaComparar {
  id: string;
  nome: string;
  cpf_cnpj?: string | null;
}

function partesDoNome(nome: string): string[] {
  return normalizarNomeCliente(nome)
    .replace(/[^a-z0-9& ]/g, " ")
    .split(/\s+/)
    .filter((p) => p && !PARTICULAS.has(p));
}

/** Distância de edição (Levenshtein) entre duas palavras curtas. */
export function distanciaEdicao(a: string, b: string): number {
  if (a === b) return 0;
  const anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = anterior[0];
    anterior[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const guardado = anterior[j];
      anterior[j] = Math.min(
        anterior[j] + 1,
        anterior[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = guardado;
    }
  }
  return anterior[b.length];
}

function palavrasParecidas(a: string, b: string): boolean {
  if (a === b) return true;
  // Uma letra trocada, sobrando ou faltando (Davila/Davilla, Bomfim/Bonfim),
  // só em palavras com 4 letras ou mais, para não confundir nomes curtos.
  return Math.min(a.length, b.length) >= 4 && distanciaEdicao(a, b) <= 1;
}

/**
 * Dois nomes são "parecidos" quando começam exatamente pelo mesmo primeiro nome e
 * todas as palavras do nome mais curto aparecem, na mesma ordem e com no máximo uma letra
 * de diferença cada, no nome mais longo. Nomes exatamente iguais (após normalizar)
 * não contam aqui: já são tratados como homônimos exatos.
 */
export function nomesParecidos(nomeA: string, nomeB: string): boolean {
  const a = partesDoNome(nomeA);
  const b = partesDoNome(nomeB);
  if (a.length === 0 || b.length === 0) return false;
  if (a.join(" ") === b.join(" ")) return false;
  const [curto, longo] = a.length <= b.length ? [a, b] : [b, a];
  // O primeiro nome tem que ser igual: "Anderson" e "Wanderson" são pessoas diferentes.
  if (curto[0] !== longo[0]) return false;
  let j = 0;
  for (const parte of curto) {
    while (j < longo.length && !palavrasParecidas(parte, longo[j])) j++;
    if (j >= longo.length) return false;
    j++;
  }
  return true;
}

function documentosDiferentes(a: ClienteParaComparar, b: ClienteParaComparar): boolean {
  const da = onlyDigits(a.cpf_cnpj ?? "");
  const db = onlyDigits(b.cpf_cnpj ?? "");
  return da.length > 0 && db.length > 0 && da !== db;
}

/**
 * Devolve grupos (com 2 ou mais cadastros) de nomes parecidos. Cadastros com
 * CPF/CNPJ preenchidos e diferentes nunca entram no mesmo grupo, porque são
 * pessoas diferentes.
 */
export function agruparNomesParecidos<T extends ClienteParaComparar>(clientes: T[]): T[][] {
  const pai = clientes.map((_, i) => i);
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  for (let i = 0; i < clientes.length; i++) {
    for (let j = i + 1; j < clientes.length; j++) {
      if (documentosDiferentes(clientes[i], clientes[j])) continue;
      if (nomesParecidos(clientes[i].nome, clientes[j].nome)) pai[raiz(i)] = raiz(j);
    }
  }
  const grupos = new Map<number, T[]>();
  clientes.forEach((c, i) => {
    const r = raiz(i);
    grupos.set(r, [...(grupos.get(r) ?? []), c]);
  });
  return [...grupos.values()].filter((g) => g.length > 1);
}
