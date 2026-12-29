import type { Conversa, EstadoCentral, Tese } from "./tipos";

const PADRAO_TESE: Partial<Tese> = { robo: true, documentos: [] };

/** Quem já mexeu na versão anterior do teste não perde o que mudou: só entram os campos novos. */
export function migrar(antigo: EstadoCentral, novo: EstadoCentral): EstadoCentral {
  if (antigo.versao === novo.versao) return antigo;
  const porId = <T extends { id: string }>(l: T[], id: string) => l.find((x) => x.id === id);
  const teses = antigo.teses.map((t) => ({ ...PADRAO_TESE, retornos: novo.teses[0]?.retornos ?? [], ...porId(novo.teses, t.id), ...(t as Partial<Tese>) }) as Tese);
  const pessoas = antigo.pessoas.map((p) => ({ ...p, responde: p.responde ?? true }));
  const etapas = antigo.etapas.map((x) => ({ ...porId(novo.etapas, x.id), ...x }));
  const conversas = antigo.conversas.map((c) => {
    const campos: Partial<Conversa> = { criadaEm: c.mensagens[0]?.em ?? 0, programadas: [], proposta: null, temperatura: null, documentosOk: [], perda: null };
    return { ...campos, ...c, ficha: c.ficha && { ...c.ficha, contrato: c.ficha.contrato ?? null, caso: c.ficha.caso ?? null } } as Conversa;
  });
  const cabe = (c: Conversa) => !porId(conversas, c.id) && porId(etapas, c.etapaId) && porId(antigo.setores, c.setorId)
    && (!c.teseId || porId(teses, c.teseId)) && (!c.responsavelId || porId(pessoas, c.responsavelId));
  return { ...novo, ...antigo, versao: novo.versao, teses, pessoas, etapas, conversas: [...conversas, ...novo.conversas.filter(cabe)] };
}
