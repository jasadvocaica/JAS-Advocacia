import { ativas, esperandoDesde, eu, podeVer, situacao } from "./central";
import type { Conversa, EstadoCentral, Situacao } from "./tipos";

/** Contas das telas "Hoje" e "Resultados". Só lê o estado, nunca muda. */
const DIA = 86_400_000;
export type GrupoHoje = "para_mim" | Extract<Situacao, "sem_retorno" | "responder" | "chamar" | "sem_proximo"> | "propostas";

const mesmoDia = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export function hoje(e: EstadoCentral, agora: number) {
  const minhas = e.conversas.filter((c) => podeVer(e, c) && !c.encerrada);
  const p = eu(e);
  const jaFoi = new Set<string>();
  const pegar = (id: GrupoHoje, f: (c: Conversa) => boolean, ordem: (c: Conversa) => number) => {
    const conversas = minhas.filter((c) => !jaFoi.has(c.id) && f(c)).sort((a, b) => ordem(a) - ordem(b));
    conversas.forEach((c) => jaFoi.add(c.id));
    return { id, conversas };
  };
  const espera = (c: Conversa) => esperandoDesde(c) ?? c.passagem?.em ?? 0;
  const volta = (c: Conversa) => c.proximo?.em ?? 0;
  const eh = (s: Situacao) => (c: Conversa) => situacao(e, c, agora) === s;
  const grupos = [
    // Quem recebe uma conversa vê o aviso antes de tudo.
    pegar("para_mim", (c) => !!c.passagem && c.passagem.dePessoaId !== p.id && (c.passagem.paraPessoaId === p.id || (!c.passagem.paraPessoaId && p.setorIds.includes(c.passagem.paraSetorId))), espera),
    pegar("sem_retorno", eh("sem_retorno"), espera),
    pegar("responder", eh("responder"), espera),
    pegar("chamar", eh("chamar"), volta),
    pegar("sem_proximo", eh("sem_proximo"), (c) => c.criadaEm),
    pegar("propostas", (c) => c.proposta?.situacao === "enviada" && agora - c.proposta.em >= e.diasPropostaParada * DIA, (c) => c.proposta!.em),
  ].filter((g) => g.conversas.length > 0);
  const abertas = minhas.filter((c) => c.proposta?.situacao === "enviada");
  return {
    grupos,
    total: jaFoi.size,
    primeira: grupos[0]?.conversas[0] ?? null,
    novos: minhas.filter((c) => !c.ficha && mesmoDia(c.criadaEm, agora)).length,
    propostas: { quantas: abertas.length, valor: abertas.reduce((s, c) => s + c.proposta!.valor, 0) },
    proximos: minhas.filter((c) => c.proximo && situacao(e, c, agora) !== "sem_retorno").sort((a, b) => a.proximo!.em - b.proximo!.em),
    programadas: minhas.filter((c) => ativas(c).length > 0).map((c) => ({ conversa: c, programada: ativas(c)[0], depois: ativas(c).length - 1 }))
      .sort((a, b) => a.programada.em - b.programada.em),
  };
}

const primeiraResposta = (c: Conversa): number | null => {
  const chegou = c.mensagens.findIndex((m) => m.de === "pessoa");
  const r = chegou < 0 ? undefined : c.mensagens.slice(chegou).find((m) => m.de === "escritorio");
  return r ? (r.em - c.mensagens[chegou].em) / 60_000 : null;
};

export interface Linha { nome: string; leads: number; propostas: number; fechados: number }

export function resultados(e: EstadoCentral, agora: number, dias: number | null) {
  const desde = dias ? agora - dias * DIA : 0;
  const leads = [
    ...e.historico.map((h) => ({ ...h, minutosResposta: h.minutosResposta as number | null, teseId: h.teseId as string | null })),
    ...e.conversas.map((c) => ({
      em: c.criadaEm, teseId: c.teseId, origem: c.origem, proposta: !!c.proposta || !!c.ficha, fechado: !!c.ficha,
      valor: c.ficha?.contrato?.valor ?? 0, perda: c.perda, minutosResposta: primeiraResposta(c),
    })),
  ].filter((l) => l.em >= desde && l.em <= agora);
  const juntar = (nome: (l: (typeof leads)[number]) => string): Linha[] => {
    const m = new Map<string, Linha>();
    for (const l of leads) {
      const n = nome(l), x = m.get(n) ?? { nome: n, leads: 0, propostas: 0, fechados: 0 };
      m.set(n, { nome: n, leads: x.leads + 1, propostas: x.propostas + (l.proposta ? 1 : 0), fechados: x.fechados + (l.fechado ? 1 : 0) });
    }
    return [...m.values()].sort((a, b) => b.leads - a.leads || a.nome.localeCompare(b.nome));
  };
  const tempos = leads.flatMap((l) => (l.minutosResposta === null ? [] : [l.minutosResposta])).sort((a, b) => a - b);
  const perdas = new Map<string, number>();
  for (const l of leads) if (l.perda) perdas.set(l.perda, (perdas.get(l.perda) ?? 0) + 1);
  return {
    leads: leads.length,
    propostas: leads.filter((l) => l.proposta).length,
    fechados: leads.filter((l) => l.fechado).length,
    valor: leads.reduce((s, l) => s + (l.fechado ? l.valor : 0), 0),
    respostaMin: tempos.length ? tempos[Math.floor((tempos.length - 1) / 2)] : null,
    porTese: juntar((l) => e.teses.find((t) => t.id === l.teseId)?.nome ?? "Assunto a descobrir"),
    porOrigem: juntar((l) => l.origem),
    perdas: [...perdas].map(([nome, quantos]) => ({ nome, quantos })).sort((a, b) => b.quantos - a.quantos),
  };
}

/** Como está cada pessoa agora: quantas conversas e quantas passaram do prazo. */
export function equipeAgora(e: EstadoCentral, agora: number) {
  return e.pessoas.map((p) => {
    const dela = e.conversas.filter((c) => !c.encerrada && c.responsavelId === p.id);
    return { id: p.id, nome: p.nome, conversas: dela.length, semRetorno: dela.filter((c) => situacao(e, c, agora) === "sem_retorno").length };
  });
}
