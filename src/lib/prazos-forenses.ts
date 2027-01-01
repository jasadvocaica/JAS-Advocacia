import { FERIADOS_CAPITAIS_2027 } from "./feriados-capitais";
import { calendario2027, comarcaDoProcesso, foroDoProcesso, nomeDoForo, tribunal, type Foro } from "./tribunais";

export { comarcaDoProcesso, foroDoProcesso, nomeDoForo, type Foro };

/**
 * Contagem de prazos: dias úteis, feriados por tribunal, recesso forense e INSS.
 *
 * Regra de segurança: na dúvida, a data sugerida é sempre a MAIS CEDO. Um dia sem expediente
 * que não foi confirmado em ato oficial, ou em lei, não estende o prazo: vira aviso na tela.
 *
 * Bases:
 * - CPC, arts. 219 (só dias úteis), 220 (suspensão de 20/12 a 20/1) e 224 (exclui o começo,
 *   inclui o fim, publicação no dia útil seguinte à disponibilização, meio expediente).
 * - CLT, art. 775-A (mesma suspensão na Justiça do Trabalho).
 * - Lei 5.010/1966, art. 62 (feriados da Justiça Federal e dos tribunais superiores).
 * - Lei 1.408/1951, art. 5º (terça-feira de Carnaval, em todo o Judiciário).
 * - Ato Conjunto TST.CSJT.GP 82/2026 (21 e 22/01/2027, só Justiça do Trabalho).
 * - Calendário de 2027 de cada tribunal, com a fonte: calendarios-2027.ts.
 * - Lei 9.784/1999, art. 66 (processo administrativo, INSS: dias corridos, sem recesso).
 */

export type MarcoInicial = "ciencia" | "disponibilizacao";

export interface FeriadoCadastrado {
  data: string;
  descricao: string;
  tipo?: string | null;
  uf?: string | null;
  cidade?: string | null;
}

export interface DiaParado { data: string; motivo: string }

export interface EntradaPrazo {
  /** AAAA-MM-DD */
  data: string;
  dias: number;
  diasUteis: boolean;
  foro: Foro;
  marco?: MarcoInicial;
  /** Prazo que não para no recesso (urgência, réu preso, alimentos e outros casos da lei). */
  correNoRecesso?: boolean;
  /** Cidade da comarca: só assim um feriado municipal cadastrado entra na conta. */
  comarca?: string | null;
  feriados?: FeriadoCadastrado[];
}

export interface ResultadoPrazo {
  /** AAAA-MM-DD */
  dataFinal: string;
  /** Primeiro dia que entrou na conta. */
  primeiroDia: string;
  passouPeloRecesso: boolean;
  /** Feriados em dia de semana que ficaram fora da conta. */
  pulados: DiaParado[];
  /** Dias dentro do prazo que podem não ter expediente. Contei como dias normais. */
  aConferir: DiaParado[];
  /** Para onde o prazo iria se nenhum desses dias tivesse expediente. */
  dataSeConfirmar: string | null;
  avisos: string[];
}

// ---------- datas sem fuso (AAAA-MM-DD) ----------
const paraUtc = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};
const paraIso = (d: Date) => d.toISOString().slice(0, 10);

export function somarDias(iso: string, dias: number): string {
  const d = paraUtc(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return paraIso(d);
}

const ehFimDeSemana = (iso: string) => [0, 6].includes(paraUtc(iso).getUTCDay());
export const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Domingo de Páscoa (calendário gregoriano). */
export function pascoa(ano: number): string {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

// ---------- calendário ----------
export function feriadosNacionais(ano: number): DiaParado[] {
  return [
    { data: `${ano}-01-01`, motivo: "Confraternização Universal" },
    { data: somarDias(pascoa(ano), -2), motivo: "Sexta-feira Santa" },
    { data: `${ano}-04-21`, motivo: "Tiradentes" },
    { data: `${ano}-05-01`, motivo: "Dia do Trabalho" },
    { data: `${ano}-09-07`, motivo: "Independência" },
    { data: `${ano}-10-12`, motivo: "Nossa Senhora Aparecida" },
    { data: `${ano}-11-02`, motivo: "Finados" },
    { data: `${ano}-11-15`, motivo: "Proclamação da República" },
    { data: `${ano}-11-20`, motivo: "Consciência Negra" },
    { data: `${ano}-12-25`, motivo: "Natal" },
  ];
}

const doAno = (ano: number, dias: Record<string, string> = {}): DiaParado[] =>
  Object.entries(dias).map(([dia, motivo]) => ({ data: `${ano}-${dia}`, motivo }));

const ehJustica = (foro: Foro) => foro !== "inss";

/** Dias sem expediente confirmados em lei ou em ato do tribunal. Estes estendem o prazo. */
export function diasParadosDoForo(foro: Foro, ano: number): DiaParado[] {
  const dias = feriadosNacionais(ano);
  if (!ehJustica(foro)) return dias;
  const p = pascoa(ano);
  dias.push({ data: somarDias(p, -47), motivo: "Carnaval" });
  const ramo = tribunal(foro)?.ramo;
  if (ramo === "federal" || ramo === "superior") {
    dias.push(
      { data: somarDias(p, -48), motivo: "Carnaval" },
      { data: somarDias(p, -4), motivo: "Semana Santa" },
      { data: somarDias(p, -3), motivo: "Semana Santa" },
      { data: `${ano}-08-11`, motivo: "Dia do Advogado" },
      { data: `${ano}-11-01`, motivo: "Todos os Santos" },
      { data: `${ano}-12-08`, motivo: "Dia da Justiça" },
    );
  }
  if (ano === 2027) dias.push(...doAno(ano, calendario2027(foro)?.parados));
  return dias;
}

/** Dias em que o tribunal costuma parar, mas que não confirmei. Não estendem: viram aviso. */
export function diasAConferir(foro: Foro, ano: number, comarca?: string | null): DiaParado[] {
  const p = pascoa(ano);
  const corpus = { data: somarDias(p, 60), motivo: "Corpus Christi" };
  if (!ehJustica(foro)) {
    return [{ data: somarDias(p, -48), motivo: "Carnaval" }, { data: somarDias(p, -47), motivo: "Carnaval" }, corpus];
  }
  const doTribunal = ano === 2027 ? calendario2027(foro)?.aConferir : undefined;
  const dias = doTribunal ? doAno(ano, doTribunal) : [
    { data: somarDias(p, -48), motivo: "Carnaval" },
    { data: somarDias(p, -46), motivo: "Quarta-feira de Cinzas" },
    { data: somarDias(p, -4), motivo: "Semana Santa" },
    { data: somarDias(p, -3), motivo: "Quinta-feira Santa" },
    corpus,
    { data: `${ano}-08-11`, motivo: "Dia do Advogado" },
    { data: `${ano}-10-28`, motivo: "Dia do Servidor" },
    { data: `${ano}-11-01`, motivo: "Todos os Santos" },
    { data: `${ano}-12-08`, motivo: "Dia da Justiça" },
  ];
  // Feriado da capital: só um aviso, porque é o fórum que decide se fecha.
  const ufs = tribunal(foro)?.ufs ?? [];
  if (ano === 2027 && comarca) {
    for (const f of FERIADOS_CAPITAIS_2027) {
      const data = `${ano}-${f.dia}`;
      if (ufs.includes(f.uf) && mesmaCidade(comarca, f.cidade) && !dias.some((d) => d.data === data)) {
        dias.push({ data, motivo: `${f.motivo}, em ${f.cidade}` });
      }
    }
  }
  return dias;
}

/** Expediente reduzido: não começa nem termina prazo nesse dia, mas ele conta no meio (CPC, 224, § 1º). */
const meioExpediente = (foro: Foro, iso: string): string | undefined =>
  iso.startsWith("2027") ? calendario2027(foro)?.meioExpediente?.[iso.slice(5)] : undefined;

/** Suspensão geral dos prazos: 20/12 a 20/1. */
export function noRecesso(iso: string): boolean {
  const md = iso.slice(5, 10);
  return md >= "12-20" || md <= "01-20";
}
/** Recesso com o fórum fechado: 20/12 a 6/1. */
const forumFechado = (iso: string) => iso.slice(5, 10) >= "12-20" || iso.slice(5, 10) <= "01-06";

const SUSPENSAO_TRABALHO: DiaParado[] = ["2027-01-21", "2027-01-22"]
  .map((data) => ({ data, motivo: "Suspensão do TST em toda a Justiça do Trabalho" }));
const suspensoesExtras = (foro: Foro) =>
  foro === "tst" || tribunal(foro)?.ramo === "trabalho" ? SUSPENSAO_TRABALHO : [];

/** Tribunais superiores: férias dos ministros. Não somo, porque a regra tem exceções; a tela avisa. */
const FERIAS_MINISTROS: Record<Foro, { nome: string; julho: boolean }> = {
  stj: { nome: "STJ", julho: true }, stf: { nome: "STF", julho: true }, tse: { nome: "TSE", julho: false }, tst: { nome: "TST", julho: true },
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const mesmaCidade = (comarca: string, cidade: string) => {
  const escapada = semAcento(cidade).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z])${escapada}([^a-z]|$)`).test(semAcento(comarca));
};

/** Feriado cadastrado pela gestora que vale para este prazo. Recesso do escritório nunca estende prazo. */
function cadastradoVale(f: FeriadoCadastrado, foro: Foro, comarca?: string | null): boolean {
  if (f.tipo === "escritorio" || foro === "inss") return false;
  // O seed antigo marca Carnaval e Corpus Christi como nacionais: por lei não são, o tribunal decide.
  if (f.tipo === "nacional" || !f.tipo) return false;
  const t = tribunal(foro);
  const uf = (f.uf || "MT").toUpperCase();
  // "Conferi" na tela de calendários grava a sigla do tribunal no lugar do estado.
  if (f.tipo === "estadual") return Boolean(t) && (uf === t!.sigla.toUpperCase() || (t!.ufs.length === 1 && t!.ufs[0] === uf));
  if (f.tipo === "municipal") {
    return Boolean(f.cidade && comarca && mesmaCidade(comarca, f.cidade)) && (!f.uf || !t || !t.ufs.length || t.ufs.includes(uf));
  }
  return false;
}

const LIMITE_DIAS = 4000;

type Conta = Omit<ResultadoPrazo, "aConferir" | "dataSeConfirmar">;

/** Faz a conta. `tambemParados` serve para saber até onde o prazo iria se os dias em dúvida parassem. */
function contar(e: EntradaPrazo, tambemParados: DiaParado[] = []): Conta & { inicio: string; semExpediente: (iso: string) => boolean } {
  if (!/^\d{4}-\d{2}-\d{2}/.test(e.data)) throw new Error("Informe a data de início do prazo.");
  if (!Number.isInteger(e.dias) || e.dias <= 0) throw new Error("Informe a quantidade de dias do prazo.");

  const cache = new Map<number, Map<string, string>>();
  const paradosDoAno = (ano: number) => {
    let mapa = cache.get(ano);
    if (!mapa) {
      mapa = new Map(diasParadosDoForo(e.foro, ano).map((d) => [d.data, d.motivo]));
      for (const f of e.feriados ?? []) {
        if (f.data.startsWith(String(ano)) && cadastradoVale(f, e.foro, e.comarca)) mapa.set(f.data.slice(0, 10), f.descricao);
      }
      for (const d of tambemParados) if (d.data.startsWith(String(ano))) mapa.set(d.data, d.motivo);
      cache.set(ano, mapa);
    }
    return mapa;
  };
  const feriado = (iso: string) => paradosDoAno(Number(iso.slice(0, 4))).get(iso);
  const semExpediente = (iso: string) => ehFimDeSemana(iso) || Boolean(feriado(iso));
  const proximoUtil = (iso: string, parado: (d: string) => boolean) => {
    let d = iso;
    while (parado(d)) d = somarDias(d, 1);
    return d;
  };

  const avisos: string[] = [];
  const pulados: DiaParado[] = [];
  let passouPeloRecesso = false;
  let base = e.data.slice(0, 10);

  // Disponibilizado no Diário: a publicação é o próximo dia útil (CPC, 224, § 2º).
  if (e.marco === "disponibilizacao" && e.foro !== "inss") {
    base = proximoUtil(somarDias(base, 1), (d) => semExpediente(d) || forumFechado(d));
  }

  let primeiroDia = "";
  let dataFinal = "";

  if (!e.diasUteis || e.foro === "inss") {
    primeiroDia = somarDias(base, 1);
    dataFinal = somarDias(base, e.dias);
    if (semExpediente(dataFinal)) {
      const depois = proximoUtil(dataFinal, semExpediente);
      if (e.foro === "inss") {
        avisos.push(`O último dia (${dataCurta(dataFinal)}) não tem expediente, então o prazo vai para ${dataCurta(depois)}.`);
        dataFinal = depois;
      } else {
        avisos.push(`O prazo termina em dia sem expediente. Se a lei permitir, ele vai para ${dataCurta(depois)}. Por segurança, deixei a data mais cedo.`);
      }
    }
    if (e.foro !== "inss" && !e.diasUteis) {
      avisos.push("Este tipo de prazo corre em dias seguidos e não para no recesso.");
    }
  } else {
    const extras = new Map(suspensoesExtras(e.foro).map((d) => [d.data, d.motivo]));
    const suspenso = (iso: string) => !e.correNoRecesso && (noRecesso(iso) || extras.has(iso));
    let contados = 0;
    let atual = base;
    for (let i = 0; i < LIMITE_DIAS && contados < e.dias; i++) {
      atual = somarDias(atual, 1);
      if (suspenso(atual)) {
        if (noRecesso(atual)) passouPeloRecesso = true;
        else if (!pulados.some((p) => p.data === atual)) pulados.push({ data: atual, motivo: extras.get(atual)! });
        continue;
      }
      if (ehFimDeSemana(atual)) continue;
      const motivo = feriado(atual);
      if (motivo) { pulados.push({ data: atual, motivo }); continue; }
      const ultimo = contados + 1 === e.dias;
      const meio = meioExpediente(e.foro, atual);
      if (meio && (contados === 0 || ultimo)) {
        pulados.push({ data: atual, motivo: `${meio}, meio expediente` });
        continue;
      }
      contados++;
      if (contados === 1) primeiroDia = atual;
      dataFinal = atual;
    }
    if (!dataFinal || contados < e.dias) throw new Error("Não foi possível calcular este prazo.");
    if (e.correNoRecesso) avisos.push("Você marcou que este prazo corre no recesso. Só feriados e fins de semana ficaram de fora.");
  }

  return { dataFinal, primeiroDia, passouPeloRecesso, pulados, avisos, inicio: somarDias(base, 1), semExpediente };
}

export function calcularPrazo(e: EntradaPrazo): ResultadoPrazo {
  const { inicio, semExpediente, ...conta } = contar(e);
  const { dataFinal, avisos } = conta;
  const anoIni = Number(inicio.slice(0, 4)), anoFim = Number(dataFinal.slice(0, 4));
  const aConferir: DiaParado[] = [];
  let dataSeConfirmar: string | null = null;

  // Dias que podem estar parados e não entraram na conta: a pessoa confere no tribunal.
  if (e.diasUteis || e.foro === "inss") {
    const todas: DiaParado[] = [];
    for (let ano = anoIni; ano <= anoFim + 1; ano++) todas.push(...diasAConferir(e.foro, ano, e.comarca));
    const duvidas = todas
      .filter((d) => !semExpediente(d.data) && (e.foro === "inss" || e.correNoRecesso || !noRecesso(d.data)))
      .sort((a, b) => a.data.localeCompare(b.data));
    aConferir.push(...duvidas.filter((d) => e.foro === "inss" ? d.data === dataFinal : d.data >= inicio && d.data <= dataFinal));
    if (aConferir.length) {
      dataSeConfirmar = contar(e, duvidas).dataFinal;
      avisos.push(
        `Confira se há expediente em ${aConferir.map((d) => `${dataCurta(d.data)} (${d.motivo})`).join(", ")}. Contei como dia normal.`
        + (dataSeConfirmar > dataFinal ? ` Se o tribunal parar, o prazo pode ir até ${dataCurta(dataSeConfirmar)}.` : ""),
      );
    }
    if (e.foro !== "inss" && (anoFim < 2026 || anoFim > 2027)) {
      avisos.push(`O calendário do tribunal de ${anoFim} ainda não está no sistema. Usei só os feriados previstos em lei.`);
    } else if (e.foro !== "inss" && anoFim === 2027 && dataFinal > "2027-01-20" && tribunal(e.foro)
      && (calendario2027(e.foro)?.situacao ?? "sem_calendario") === "sem_calendario") {
      avisos.push("Não achei o calendário de 2027 deste tribunal. Usei só os feriados previstos em lei.");
    }
  }
  const ferias = FERIAS_MINISTROS[e.foro];
  if (ferias && e.diasUteis && !e.correNoRecesso) {
    const passaPor = (de: string, ate: string) => inicio <= ate && dataFinal >= de;
    const periodos = [
      ...(passaPor(`${anoFim}-01-21`, `${anoFim}-01-31`) ? ["de 21 a 31/01"] : []),
      ...(ferias.julho && passaPor(`${anoFim}-07-02`, `${anoFim}-07-31`) ? ["de 2 a 31/07"] : []),
    ];
    if (periodos.length) {
      avisos.push(`No ${ferias.nome}, o prazo também pode parar nas férias dos ministros, ${periodos.join(" e ")}. Contei como dias normais: confira no tribunal.`);
    }
  }
  if (!tribunal(e.foro) && e.foro !== "inss" && e.diasUteis) {
    avisos.push("Só usei os feriados previstos em lei e o recesso. Confira o calendário do tribunal.");
  }

  return { ...conta, aConferir, dataSeConfirmar };
}

/** Meta interna da equipe: volta N dias úteis a partir do prazo. */
export function voltarDiasUteis(iso: string, dias: number, feriados: FeriadoCadastrado[] = []): string {
  const extras = new Set(feriados.map((f) => f.data.slice(0, 10)));
  let d = iso.slice(0, 10);
  let n = 0;
  while (n < dias) {
    d = somarDias(d, -1);
    if (ehFimDeSemana(d) || extras.has(d) || feriadosNacionais(Number(d.slice(0, 4))).some((f) => f.data === d)) continue;
    n++;
  }
  return d;
}

// ---------- revisão dos prazos já lançados (só mostra, nunca altera) ----------
export interface PrazoLancado {
  id: string;
  titulo: string;
  tipo: string;
  status: string;
  data_intimacao: string | null;
  data_prazo_judicial?: string | null;
  prazo_conferido?: boolean | null;
  numero_cnj?: string | null;
  comarca?: string | null;
  tipoPrazo?: { dias: number; dias_uteis: boolean } | null;
}
export interface PrazoParaRevisar {
  item: PrazoLancado;
  lancada: string;
  recalculada: string;
  /** A data lançada fica depois da recalculada: risco de perder o prazo. */
  risco: boolean;
  /** A data lançada só vale se o tribunal parar nestes dias, que ninguém confirmou ainda. */
  dependeDe: DiaParado[];
  foro: Foro;
}

export function prazosParaRevisar(itens: PrazoLancado[], hoje: string, feriados: FeriadoCadastrado[] = []): PrazoParaRevisar[] {
  const lista: PrazoParaRevisar[] = [];
  for (const item of itens) {
    if (!["prazo_fatal", "prazo_processual"].includes(item.tipo)) continue;
    if (["concluido", "cancelado"].includes(item.status)) continue;
    if (!item.data_intimacao || !item.data_prazo_judicial || !item.tipoPrazo?.dias_uteis || item.tipoPrazo.dias <= 0) continue;
    const foro = foroDoProcesso(item.numero_cnj) ?? "outro";
    const { dataFinal, dataSeConfirmar, aConferir } = calcularPrazo({
      data: item.data_intimacao, dias: item.tipoPrazo.dias, diasUteis: true, foro, feriados,
      comarca: item.comarca || comarcaDoProcesso(item.numero_cnj),
    });
    const lancada = item.data_prazo_judicial.slice(0, 10);
    if (lancada === dataFinal || (lancada < hoje && dataFinal < hoje)) continue;
    const dependeDe = lancada > dataFinal && dataSeConfirmar && lancada <= dataSeConfirmar ? aConferir : [];
    lista.push({ item, lancada, recalculada: dataFinal, risco: lancada > dataFinal, dependeDe, foro });
  }
  return lista.sort((a, b) => Number(b.risco) - Number(a.risco) || a.lancada.localeCompare(b.lancada));
}
