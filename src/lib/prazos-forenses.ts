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
 * - Lei 5.010/1966, art. 62 (feriados da Justiça Federal).
 * - Ato Conjunto TST.CSJT.GP 82/2026 (21 e 22/01/2027, só Justiça do Trabalho).
 * - Portaria TJMT 1708/2026-PRES (calendário 2027, datas divulgadas pela imprensa).
 * - Lei 9.784/1999, art. 66 (processo administrativo, INSS: dias corridos, sem recesso).
 */

export type Foro = "tjmt" | "trf1" | "trt23" | "outro" | "inss";
export type MarcoInicial = "ciencia" | "disponibilizacao";

export const FORO_LABELS: Record<Foro, string> = {
  tjmt: "Justiça Estadual (TJMT)",
  trf1: "Justiça Federal (TRF1)",
  trt23: "Justiça do Trabalho (TRT23)",
  outro: "Outro tribunal",
  inss: "INSS ou outro órgão administrativo",
};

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

/** Dias sem expediente confirmados em lei ou em ato do tribunal. Estes estendem o prazo. */
export function diasParadosDoForo(foro: Foro, ano: number): DiaParado[] {
  const dias = feriadosNacionais(ano);
  if (foro === "inss" || foro === "outro") return dias;

  const p = pascoa(ano);
  const carnaval = [
    { data: somarDias(p, -48), motivo: "Carnaval" },
    { data: somarDias(p, -47), motivo: "Carnaval" },
  ];
  if (foro === "trf1" || foro === "trt23") {
    // Lei 5.010/1966, art. 62. O TRT23 publica os mesmos dias no calendário dele.
    dias.push(
      ...carnaval,
      { data: somarDias(p, -4), motivo: "Semana Santa" },
      { data: somarDias(p, -3), motivo: "Semana Santa" },
      { data: `${ano}-08-11`, motivo: "Dia do Advogado" },
      { data: `${ano}-11-01`, motivo: "Todos os Santos" },
      { data: `${ano}-12-08`, motivo: "Dia da Justiça" },
    );
  }
  if (foro === "tjmt") {
    dias.push(...carnaval);
    if (ano === 2027) {
      dias.push(
        { data: "2027-03-25", motivo: "Semana Santa" },
        { data: "2027-05-27", motivo: "Corpus Christi" },
        { data: "2027-05-28", motivo: "Ponto facultativo do TJMT" },
        { data: "2027-12-08", motivo: "Dia da Justiça" },
      );
    }
  }
  return dias;
}

/** Dias em que o tribunal costuma parar, mas que não confirmei. Não estendem: viram aviso. */
export function diasAConferir(foro: Foro, ano: number): DiaParado[] {
  const p = pascoa(ano);
  const corpus = { data: somarDias(p, 60), motivo: "Corpus Christi" };
  const servidor = { data: `${ano}-10-28`, motivo: "Dia do Servidor" };
  const carnaval = [
    { data: somarDias(p, -48), motivo: "Carnaval" },
    { data: somarDias(p, -47), motivo: "Carnaval" },
  ];
  switch (foro) {
    case "trf1": return [corpus, servidor];
    case "trt23": return [{ data: somarDias(p, -46), motivo: "Quarta-feira de Cinzas" }, corpus, servidor];
    case "tjmt": return ano === 2027
      ? [{ data: "2027-08-11", motivo: "Dia do Advogado" }, servidor, { data: "2027-11-01", motivo: "véspera de Finados" }]
      : [{ data: somarDias(p, -3), motivo: "Semana Santa" }, corpus, { data: `${ano}-08-11`, motivo: "Dia do Advogado" }, servidor, { data: `${ano}-12-08`, motivo: "Dia da Justiça" }];
    case "outro": return [...carnaval, { data: somarDias(p, -3), motivo: "Semana Santa" }, corpus, { data: `${ano}-08-11`, motivo: "Dia do Advogado" }, servidor, { data: `${ano}-12-08`, motivo: "Dia da Justiça" }];
    default: return [...carnaval, corpus];
  }
}

/** Expediente reduzido: não começa nem termina prazo nesse dia, mas ele conta no meio (CPC, 224, § 1º). */
function meioExpediente(foro: Foro, iso: string): boolean {
  return foro !== "inss" && iso === somarDias(pascoa(Number(iso.slice(0, 4))), -46);
}

/** Suspensão geral dos prazos: 20/12 a 20/1. */
export function noRecesso(iso: string): boolean {
  const md = iso.slice(5, 10);
  return md >= "12-20" || md <= "01-20";
}
/** Recesso com o fórum fechado: 20/12 a 6/1. */
const forumFechado = (iso: string) => iso.slice(5, 10) >= "12-20" || iso.slice(5, 10) <= "01-06";

const SUSPENSOES_EXTRAS: Partial<Record<Foro, DiaParado[]>> = {
  trt23: [
    { data: "2027-01-21", motivo: "Suspensão do TST em toda a Justiça do Trabalho" },
    { data: "2027-01-22", motivo: "Suspensão do TST em toda a Justiça do Trabalho" },
  ],
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

/** Feriado cadastrado pela gestora que vale para este prazo. Recesso do escritório nunca estende prazo. */
function cadastradoVale(f: FeriadoCadastrado, foro: Foro, comarca?: string | null): boolean {
  if (f.tipo === "escritorio" || foro === "inss") return false;
  // O seed antigo marca Carnaval e Corpus Christi como nacionais: por lei não são, o tribunal decide.
  if (f.tipo === "nacional" || !f.tipo) return false;
  if (f.tipo === "estadual") return foro !== "outro" && (!f.uf || f.uf.toUpperCase() === "MT");
  if (f.tipo === "municipal") return Boolean(f.cidade && comarca && semAcento(comarca).includes(semAcento(f.cidade)));
  return false;
}

/** Descobre onde corre o prazo pelo número do processo (padrão do CNJ). */
export function foroDoProcesso(numeroCnj?: string | null): Foro | null {
  const n = (numeroCnj ?? "").replace(/\D/g, "");
  if (n.length !== 20) return null;
  const trecho = n.slice(13, 16);
  if (trecho === "811") return "tjmt";
  if (trecho === "401") return "trf1";
  if (trecho === "523") return "trt23";
  return "outro";
}

const LIMITE_DIAS = 4000;

export function calcularPrazo(e: EntradaPrazo): ResultadoPrazo {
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
    const extras = new Map((SUSPENSOES_EXTRAS[e.foro] ?? []).map((d) => [d.data, d.motivo]));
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
      if ((contados === 0 || ultimo) && meioExpediente(e.foro, atual)) {
        pulados.push({ data: atual, motivo: "Quarta-feira de Cinzas, meio expediente" });
        continue;
      }
      contados++;
      if (contados === 1) primeiroDia = atual;
      dataFinal = atual;
    }
    if (!dataFinal || contados < e.dias) throw new Error("Não foi possível calcular este prazo.");
    if (e.correNoRecesso) avisos.push("Você marcou que este prazo corre no recesso. Só feriados e fins de semana ficaram de fora.");
  }

  // Dias que podem estar parados e não entraram na conta: a pessoa confere no tribunal.
  const inicio = somarDias(base, 1);
  const anoIni = Number(inicio.slice(0, 4)), anoFim = Number(dataFinal.slice(0, 4));
  if (e.diasUteis || e.foro === "inss") {
    const duvidas: DiaParado[] = [];
    for (let ano = anoIni; ano <= anoFim; ano++) {
      for (const d of diasAConferir(e.foro, ano)) {
        const dentro = e.foro === "inss" ? d.data === dataFinal : d.data >= inicio && d.data <= dataFinal;
        if (dentro && !semExpediente(d.data) && (e.correNoRecesso || !noRecesso(d.data))) duvidas.push(d);
      }
    }
    if (duvidas.length) {
      avisos.push(`Confira se há expediente em ${duvidas.map((d) => `${dataCurta(d.data)} (${d.motivo})`).join(", ")}. Contei como dia normal.`);
    }
    if (e.foro !== "inss" && (anoFim < 2026 || anoFim > 2027)) {
      avisos.push(`O calendário do tribunal de ${anoFim} ainda não está no sistema. Usei só os feriados previstos em lei.`);
    }
  }
  if (e.foro === "outro" && e.diasUteis) {
    avisos.push("Só usei os feriados nacionais e o recesso. Confira o calendário do tribunal.");
  }

  return { dataFinal, primeiroDia, passouPeloRecesso, pulados, avisos };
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
  foro: Foro;
}

export function prazosParaRevisar(itens: PrazoLancado[], hoje: string, feriados: FeriadoCadastrado[] = []): PrazoParaRevisar[] {
  const lista: PrazoParaRevisar[] = [];
  for (const item of itens) {
    if (!["prazo_fatal", "prazo_processual"].includes(item.tipo)) continue;
    if (["concluido", "cancelado"].includes(item.status)) continue;
    if (!item.data_intimacao || !item.data_prazo_judicial || !item.tipoPrazo?.dias_uteis || item.tipoPrazo.dias <= 0) continue;
    const foro = foroDoProcesso(item.numero_cnj) ?? "outro";
    const { dataFinal } = calcularPrazo({
      data: item.data_intimacao, dias: item.tipoPrazo.dias, diasUteis: true, foro, comarca: item.comarca, feriados,
    });
    const lancada = item.data_prazo_judicial.slice(0, 10);
    if (lancada === dataFinal || (lancada < hoje && dataFinal < hoje)) continue;
    lista.push({ item, lancada, recalculada: dataFinal, risco: lancada > dataFinal, foro });
  }
  return lista.sort((a, b) => Number(b.risco) - Number(a.risco) || a.lancada.localeCompare(b.lancada));
}
