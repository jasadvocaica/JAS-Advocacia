import { CALENDARIOS_2027 } from "./calendarios-2027";
import { COMARCAS_POR_CODIGO } from "./comarcas-por-codigo";

/** Id do lugar onde o prazo corre: "tjmt", "trf1", "trt23", "stj"..., "eleitoral", "militar", "outro" ou "inss". */
export type Foro = string;

export type Ramo = "estadual" | "federal" | "trabalho" | "superior" | "outros";

export interface Tribunal {
  id: Foro;
  sigla: string;
  nome: string;
  ramo: Ramo;
  /** Estados atendidos. Vazio quando vale para o país todo. */
  ufs: string[];
}

export interface CalendarioTribunal {
  /**
   * "ato": li no site do tribunal e comparei dia por dia. "resumo": achei, mas não abri o texto para comparar.
   * "noticia": só jornal ou site jurídico. "sem_calendario": não achei. Fora de "ato", só dia de lei estende.
   */
  situacao: "ato" | "resumo" | "noticia" | "sem_calendario";
  ato?: string;
  /** Endereço onde li o calendário. */
  fonte?: string;
  /** MM-DD: dia inteiro sem expediente. Estende o prazo. */
  parados: Record<string, string>;
  /** MM-DD: expediente reduzido. Não começa nem termina prazo, mas conta no meio (CPC, 224, § 1º). */
  meioExpediente?: Record<string, string>;
  /** MM-DD: pode não ter expediente. Nunca estende o prazo: vira aviso. */
  aConferir: Record<string, string>;
}

// Códigos do número único: Resolução CNJ 65/2008. Na Justiça Estadual a ordem é a alfabética dos estados.
const ESTADOS: [string, string, string][] = [
  ["AC", "Acre", "do"], ["AL", "Alagoas", "de"], ["AP", "Amapá", "do"], ["AM", "Amazonas", "do"], ["BA", "Bahia", "da"],
  ["CE", "Ceará", "do"], ["DF", "Distrito Federal", "do"], ["ES", "Espírito Santo", "do"], ["GO", "Goiás", "de"],
  ["MA", "Maranhão", "do"], ["MT", "Mato Grosso", "de"], ["MS", "Mato Grosso do Sul", "de"], ["MG", "Minas Gerais", "de"],
  ["PA", "Pará", "do"], ["PB", "Paraíba", "da"], ["PR", "Paraná", "do"], ["PE", "Pernambuco", "de"], ["PI", "Piauí", "do"],
  ["RJ", "Rio de Janeiro", "do"], ["RN", "Rio Grande do Norte", "do"], ["RS", "Rio Grande do Sul", "do"],
  ["RO", "Rondônia", "de"], ["RR", "Roraima", "de"], ["SC", "Santa Catarina", "de"], ["SE", "Sergipe", "de"],
  ["SP", "São Paulo", "de"], ["TO", "Tocantins", "do"],
];

const REGIOES_FEDERAIS = [
  "AC AM AP BA DF GO MA MT PA PI RO RR TO", "ES RJ", "MS SP", "PR RS SC", "AL CE PB PE RN SE", "MG",
];
const REGIOES_TRABALHO = [
  "RJ", "SP", "MG", "RS", "BA", "PE", "CE", "AP PA", "PR", "DF TO", "AM RR", "SC", "PB", "AC RO", "SP", "MA", "ES", "GO",
  "AL", "SE", "RN", "PI", "MT", "MS",
];

export const TRIBUNAIS: Tribunal[] = [
  ...ESTADOS.map(([uf, nome, prep]): Tribunal => {
    const sigla = uf === "DF" ? "TJDFT" : `TJ${uf}`;
    return { id: sigla.toLowerCase(), sigla, nome: `Justiça Estadual ${prep} ${nome}`, ramo: "estadual", ufs: [uf] };
  }),
  ...REGIOES_FEDERAIS.map((ufs, i): Tribunal => ({
    id: `trf${i + 1}`, sigla: `TRF${i + 1}`, nome: "Justiça Federal", ramo: "federal", ufs: ufs.split(" "),
  })),
  ...REGIOES_TRABALHO.map((ufs, i): Tribunal => ({
    id: `trt${i + 1}`, sigla: `TRT${i + 1}`, nome: "Justiça do Trabalho", ramo: "trabalho", ufs: ufs.split(" "),
  })),
  { id: "stj", sigla: "STJ", nome: "Superior Tribunal de Justiça", ramo: "superior", ufs: [] },
  { id: "stf", sigla: "STF", nome: "Supremo Tribunal Federal", ramo: "superior", ufs: [] },
  { id: "tst", sigla: "TST", nome: "Tribunal Superior do Trabalho", ramo: "superior", ufs: [] },
  { id: "tse", sigla: "TSE", nome: "Tribunal Superior Eleitoral", ramo: "superior", ufs: [] },
  { id: "stm", sigla: "STM", nome: "Superior Tribunal Militar", ramo: "superior", ufs: [] },
  { id: "eleitoral", sigla: "TRE", nome: "Justiça Eleitoral nos estados", ramo: "outros", ufs: [] },
  { id: "militar", sigla: "Militar", nome: "Justiça Militar", ramo: "outros", ufs: [] },
];

export const RAMO_LABELS: Record<Ramo, string> = {
  estadual: "Justiça Estadual", federal: "Justiça Federal", trabalho: "Justiça do Trabalho",
  superior: "Tribunais superiores", outros: "Outros",
};

const POR_ID = new Map(TRIBUNAIS.map((t) => [t.id, t]));
export const tribunal = (foro: Foro): Tribunal | null => POR_ID.get(foro) ?? null;

export function nomeDoForo(foro: Foro): string {
  if (foro === "inss") return "INSS ou outro órgão administrativo";
  const t = tribunal(foro);
  if (!t) return "Outro tribunal";
  const lugar = (t.ramo === "federal" || t.ramo === "trabalho") && t.ufs.length <= 2 ? `, ${t.ufs.join(" e ")}` : "";
  return `${t.nome} (${t.sigla}${lugar})`;
}

export const calendario2027 = (foro: Foro): CalendarioTribunal | null => CALENDARIOS_2027[foro] ?? null;

const soNumeros = (cnj?: string | null) => (cnj ?? "").replace(/\D/g, "");

/** Descobre onde corre o prazo pelo número do processo (NNNNNNN-DD.AAAA.J.TR.OOOO). */
export function foroDoProcesso(numeroCnj?: string | null): Foro | null {
  const n = soNumeros(numeroCnj);
  if (n.length !== 20) return null;
  const j = n[13], tr = Number(n.slice(14, 16));
  let id = "outro";
  if (j === "8" && tr >= 1 && tr <= 27) id = TRIBUNAIS[tr - 1].id;
  else if (j === "4") id = `trf${tr}`;
  else if (j === "5") id = tr === 0 ? "tst" : `trt${tr}`;
  else if (j === "6") id = tr === 0 ? "tse" : "eleitoral";
  else if (j === "1") id = "stf";
  else if (j === "3") id = "stj";
  else if (j === "7") id = tr === 0 ? "stm" : "militar";
  else if (j === "9") id = "militar";
  return POR_ID.has(id) ? id : "outro";
}

const cidadePorCodigo = new Map(
  Object.entries(COMARCAS_POR_CODIGO).flatMap(([jtr, cidades]) =>
    Object.entries(cidades).flatMap(([cidade, codigos]) => codigos.split(" ").map((c) => [jtr + c, cidade] as const))),
);

/** Cidade pelo código de origem. Só TJSP, TRF3 e TRF4 têm a tabela lida; nos outros, vale a comarca do cadastro. */
export function comarcaDoProcesso(numeroCnj?: string | null): string | null {
  const n = soNumeros(numeroCnj);
  return n.length === 20 ? cidadePorCodigo.get(n.slice(13)) ?? null : null;
}
