import type { Conversa, EstadoCentral, Mensagem, PapelEtapa, Situacao, Temperatura, Tese } from "./tipos";
import { escreverRascunho, perguntasQueValem, reagirAMensagem } from "./robo";

const MIN = 60_000;
const DIA = 24 * 60 * MIN;

export type Acao =
  | { tipo: "enviar"; id: string; texto: string }
  | { tipo: "enviar_arquivo"; id: string; nome: string }
  | { tipo: "receber"; id: string; texto: string; audio?: boolean; formato?: "foto" | "documento" }
  | { tipo: "programar"; id: string; itens: { texto: string; em: number }[] }
  | { tipo: "programar_retornos"; id: string }
  | { tipo: "retomar_programadas"; id: string }
  | { tipo: "cancelar_programada"; id: string; programadaId: string | null }
  | { tipo: "relogio" }
  | { tipo: "proposta"; id: string; valor: number; forma: string }
  | { tipo: "documento"; id: string; documentoId: string }
  | { tipo: "contrato_assinado"; id: string }
  | { tipo: "temperatura"; id: string; valor: Temperatura | null }
  | { tipo: "robo"; id: string; ligar: boolean }
  | { tipo: "aprovar_rascunho"; id: string; texto: string }
  | { tipo: "descartar_rascunho"; id: string }
  | { tipo: "lida"; id: string }
  | { tipo: "passar"; id: string; setorId: string; pessoaId: string | null; recado: string; comResumo?: boolean }
  | { tipo: "assumir"; id: string }
  | { tipo: "etapa"; id: string; etapaId: string }
  | { tipo: "etiqueta"; id: string; etiquetaId: string }
  | { tipo: "tese"; id: string; teseId: string | null }
  | { tipo: "resposta"; id: string; perguntaId: string; texto: string }
  | { tipo: "proximo"; id: string; texto: string; em: number }
  | { tipo: "sem_proximo"; id: string }
  | { tipo: "nota"; id: string; texto: string }
  | { tipo: "encerrar"; id: string; motivo: string }
  | { tipo: "reabrir"; id: string }
  | { tipo: "virar_cliente"; id: string }
  | { tipo: "nova_conversa"; nome: string; texto: string; origem: string; audio?: boolean }
  | { tipo: "ver_como"; pessoaId: string }
  | { tipo: "adiantar"; ms: number }
  | { tipo: "ajustar"; mudar: (e: EstadoCentral) => EstadoCentral }
  | { tipo: "trocar_tudo"; estado: EstadoCentral };

export const eu = (e: EstadoCentral) => e.pessoas.find((p) => p.id === e.euId) ?? e.pessoas[0];
export const nomePessoa = (e: EstadoCentral, id: string | null) => e.pessoas.find((p) => p.id === id)?.nome ?? "Ninguém";
export const nomeSetor = (e: EstadoCentral, id: string | null) => e.setores.find((s) => s.id === id)?.nome ?? "Sem setor";
export const teseDa = (e: EstadoCentral, c: Conversa): Tese | null => e.teses.find((t) => t.id === c.teseId) ?? null;

const etapaDe = (e: EstadoCentral, papel: PapelEtapa) => e.etapas.find((x) => x.papel === papel)?.id ?? null;
const etapaAberta = (e: EstadoCentral) => { const l = e.etapas.filter((x) => !x.papel); return (l[1] ?? l[0] ?? e.etapas[0]).id; };
export const ativas = (c: Conversa) => c.programadas.filter((p) => !p.parada).sort((a, b) => a.em - b.em);
export const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: v % 1 ? 2 : 0 });
/** Linha em branco separa em mensagens curtas, uma depois da outra. */
export const dividir = (texto: string) => texto.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);

/** Empurra para a próxima hora permitida, para ninguém receber mensagem à noite. */
export function noHorario(e: EstadoCentral, t: number): number {
  const d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
  if (h < e.horario.das) return diaAs(t, 0, e.horario.das);
  return h >= e.horario.ate ? diaAs(t, 1, e.horario.das) : t;
}

export const documentosQueFaltam = (e: EstadoCentral, c: Conversa) => teseDa(e, c)?.documentos.filter((d) => !c.documentosOk.includes(d.id)) ?? [];

/** O caso em poucas linhas, para quem vai receber a conversa não precisar ler tudo. */
export function resumo(e: EstadoCentral, c: Conversa): string {
  const t = teseDa(e, c);
  const falta = documentosQueFaltam(e, c);
  return [
    `${c.nome}, ${c.telefone}. Veio de: ${c.origem}.`,
    `Tese: ${t?.nome ?? "a descobrir"}.`,
    ...(t ? perguntasQueValem(t, c).map((p) => `${p.texto} ${c.respostas[p.id] ?? "Ainda não respondeu."}`) : []),
    ...(falta.length ? [`Falta receber: ${falta.map((d) => d.texto).join(", ")}.`] : []),
    ...(c.proposta ? [`Proposta de ${moeda(c.proposta.valor)}${c.proposta.forma ? `, ${c.proposta.forma}` : ""}: ${c.proposta.situacao}.`] : []),
  ].join("\n");
}

export function novoId(e: EstadoCentral, prefixo: string): [EstadoCentral, string] {
  const contador = e.contador + 1;
  return [{ ...e, contador }, `${prefixo}-${contador}`];
}

const fimDoDia = (t: number) => { const d = new Date(t); d.setHours(23, 59, 59, 999); return d.getTime(); };
export function diaAs(base: number, dias: number, hora: number): number {
  const d = new Date(base); d.setDate(d.getDate() + dias); d.setHours(hora, 0, 0, 0); return d.getTime();
}

export function ultimaDeGente(c: Conversa): Mensagem | null {
  for (let i = c.mensagens.length - 1; i >= 0; i--) if (c.mensagens[i].de !== "aviso") return c.mensagens[i];
  return null;
}

/** Desde quando a pessoa espera: a primeira mensagem dela depois da nossa última resposta. */
export function esperandoDesde(c: Conversa): number | null {
  let desde: number | null = null;
  for (let i = c.mensagens.length - 1; i >= 0; i--) {
    const m = c.mensagens[i];
    if (m.de === "escritorio") break;
    if (m.de === "pessoa") desde = m.em;
  }
  return desde;
}

/** Quem tem de agir agora: na passagem, é o setor que recebe. */
export const setorAtual = (c: Conversa) => c.passagem?.paraSetorId ?? c.setorId;

export function situacao(e: EstadoCentral, c: Conversa, agora: number): Situacao {
  if (c.encerrada) return "encerrada";
  const prazo = (e.setores.find((s) => s.id === setorAtual(c))?.prazoMin ?? 60) * MIN;
  const desde = esperandoDesde(c);
  if (desde !== null && agora - desde >= prazo) return "sem_retorno";
  // Passar de setor não zera a espera: se ninguém assumir no prazo, volta para o vermelho.
  if (c.passagem && agora - c.passagem.em >= prazo) return "sem_retorno";
  if (desde !== null || c.passagem) return "responder";
  if (!c.proximo) return ativas(c).length ? "esperando" : "sem_proximo";
  return c.proximo.em <= fimDoDia(agora) ? "chamar" : "esperando";
}

const ORDEM: Situacao[] = ["sem_retorno", "responder", "chamar", "sem_proximo", "esperando", "encerrada"];

export function podeVer(e: EstadoCentral, c: Conversa): boolean {
  const p = eu(e);
  if (p.gestora) return true;
  return p.setorIds.includes(c.setorId) || c.responsavelId === p.id
    || (!!c.passagem && (p.setorIds.includes(c.passagem.paraSetorId) || c.passagem.paraPessoaId === p.id));
}

export const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export interface Filtros { setorId: string; busca: string; etiquetaId: string; teseId: string; minhas: boolean }
export const SEM_FILTRO: Filtros = { setorId: "", busca: "", etiquetaId: "", teseId: "", minhas: false };

export function filtrar(e: EstadoCentral, f: Filtros): Conversa[] {
  const b = semAcento(f.busca.trim());
  return e.conversas.filter((c) => podeVer(e, c)
    && (!f.setorId || setorAtual(c) === f.setorId || c.setorId === f.setorId)
    && (!f.etiquetaId || c.etiquetaIds.includes(f.etiquetaId))
    && (!f.teseId || c.teseId === f.teseId)
    && (!f.minhas || c.responsavelId === e.euId || c.passagem?.paraPessoaId === e.euId)
    && (!b || semAcento([c.nome, c.telefone, teseDa(e, c)?.nome ?? "", ...c.mensagens.flatMap((m) => [m.texto, m.transcricao ?? ""])].join(" ")).includes(b)));
}

export function agrupar(e: EstadoCentral, lista: Conversa[], agora: number): { situacao: Situacao; conversas: Conversa[] }[] {
  const chave = (c: Conversa, s: Situacao) =>
    s === "chamar" || s === "esperando" ? c.proximo?.em ?? ativas(c)[0]?.em ?? 0
      : s === "encerrada" ? -c.encerrada!.em
        : esperandoDesde(c) ?? c.passagem?.em ?? ultimaDeGente(c)?.em ?? 0;
  return ORDEM.map((s) => ({
    situacao: s,
    conversas: lista.filter((c) => situacao(e, c, agora) === s).sort((a, b) => chave(a, s) - chave(b, s)),
  })).filter((g) => g.conversas.length > 0);
}

function mudarConversa(e: EstadoCentral, id: string, f: (c: Conversa) => Conversa): EstadoCentral {
  return { ...e, conversas: e.conversas.map((c) => (c.id === id ? f(c) : c)) };
}

function comMensagem(e: EstadoCentral, id: string, m: Omit<Mensagem, "id">): EstadoCentral {
  const [e2, mid] = novoId(e, "m");
  return mudarConversa(e2, id, (c) => ({ ...c, mensagens: [...c.mensagens, { ...m, id: mid }] }));
}
const aviso = (e: EstadoCentral, id: string, texto: string, agora: number) =>
  comMensagem(e, id, { de: "aviso", tipo: "texto", texto, em: agora });

const retomada = (e: EstadoCentral, agora: number) => ({ texto: "Retomar, se a pessoa não responder", em: diaAs(agora, e.diasParaRetomar, 9), automatico: true });

function responder(e: EstadoCentral, id: string, partes: string[], agora: number, perguntaId: string | null, tipo: "texto" | "documento" = "texto"): EstadoCentral {
  const p = eu(e);
  if (!partes.length || !p.responde) return e;
  const e2 = partes.reduce((x, texto, i) => comMensagem(x, id, { de: "escritorio", tipo, texto, em: agora + i, autor: p.nome }), e);
  return mudarConversa(e2, id, (c) => ({
    ...c,
    // Quem responde passa a cuidar. Assim nenhuma conversa fica sem dono.
    ...(c.passagem
      ? { setorId: c.passagem.paraSetorId, passagem: null, responsavelId: p.id }
      : { responsavelId: c.responsavelId ?? p.id }),
    rascunho: null,
    naoLidas: 0,
    perguntaFeitaId: perguntaId ?? c.perguntaFeitaId,
    // Toda conversa respondida já sai com uma data para voltar nela.
    proximo: c.proximo && c.proximo.em > fimDoDia(agora) ? c.proximo : ativas(c).length ? null : retomada(e, agora),
  }));
}

function programar(e: EstadoCentral, id: string, itens: { texto: string; em: number }[], agora: number): EstadoCentral {
  const bons = itens.filter((i) => i.texto.trim() && i.em > agora);
  if (!bons.length || !eu(e).responde) return e;
  let r = e;
  for (const i of bons) {
    const [r2, pid] = novoId(r, "pr");
    r = mudarConversa(r2, id, (c) => ({ ...c, programadas: [...c.programadas, { id: pid, texto: i.texto.trim(), em: noHorario(e, i.em), autor: eu(e).nome, parada: false }] }));
  }
  return mudarConversa(r, id, (c) => ({ ...c, proximo: c.proximo?.automatico ? null : c.proximo }));
}

/** Coloca na conversa as programadas que já deram a hora. No teste, "enviar" é só isso. */
function entregarProgramadas(e: EstadoCentral, agora: number): EstadoCentral {
  let r = e;
  for (const c of e.conversas) for (const p of ativas(c)) {
    if (p.em > agora) break;
    r = comMensagem(r, c.id, { de: "escritorio", tipo: "texto", texto: p.texto, em: p.em, autor: `${p.autor}, programada` });
    r = mudarConversa(r, c.id, (x) => {
      const n = { ...x, programadas: x.programadas.filter((y) => y.id !== p.id) };
      return { ...n, proximo: n.proximo ?? (ativas(n).length ? null : retomada(e, p.em)) };
    });
  }
  return r;
}

export function aplicar(e: EstadoCentral, a: Acao, agora: number): EstadoCentral {
  switch (a.tipo) {
    case "enviar": return responder(e, a.id, dividir(a.texto), agora, null);
    case "enviar_arquivo": return responder(e, a.id, [a.nome], agora, null, "documento");
    case "aprovar_rascunho": {
      const c = e.conversas.find((x) => x.id === a.id);
      return responder(e, a.id, dividir(a.texto), agora, c?.rascunho?.perguntaId ?? null);
    }
    case "programar": return programar(e, a.id, a.itens, agora);
    case "programar_retornos": {
      const c = e.conversas.find((x) => x.id === a.id);
      // Retorno de venda é só para lead. Quem já é cliente fica de fora.
      if (!c || c.ficha) return e;
      return programar(e, a.id, (teseDa(e, c)?.retornos ?? []).map((r) => ({ texto: r.texto, em: diaAs(agora, r.dias, 9) })), agora);
    }
    case "retomar_programadas": return mudarConversa(e, a.id, (c) => {
      const primeira = Math.min(...c.programadas.map((p) => p.em));
      const anda = Math.max(0, diaAs(agora, 1, 9) - primeira);
      return { ...c, programadas: c.programadas.map((p) => ({ ...p, parada: false, em: noHorario(e, p.em + anda) })), proximo: c.proximo?.automatico ? null : c.proximo };
    });
    case "cancelar_programada": return mudarConversa(e, a.id, (c) => ({ ...c, programadas: a.programadaId ? c.programadas.filter((p) => p.id !== a.programadaId) : [] }));
    case "relogio": return entregarProgramadas(e, agora);
    case "descartar_rascunho": return mudarConversa(e, a.id, (c) => ({ ...c, rascunho: null }));
    case "receber": {
      if (!a.audio && !a.texto.trim()) return e;
      let e2 = comMensagem(e, a.id, a.audio
        ? { de: "pessoa", tipo: "audio", texto: "Áudio de 20 segundos", transcricao: a.texto.trim() || "Prefiro explicar por áudio, para mim é mais fácil.", em: agora }
        : { de: "pessoa", tipo: a.formato ?? "texto", texto: a.texto.trim(), em: agora });
      e2 = mudarConversa(e2, a.id, (c) => ({
        ...c,
        encerrada: null,
        perda: null,
        etapaId: c.encerrada && !c.ficha && c.etapaId === etapaDe(e, "nao") ? etapaAberta(e) : c.etapaId,
        naoLidas: c.naoLidas + 1,
        // Respondeu: nada programado sai por cima da conversa.
        programadas: c.programadas.map((p) => ({ ...p, parada: true })),
        proximo: c.proximo?.automatico ? null : c.proximo,
      }));
      return mudarConversa(e2, a.id, (c) => reagirAMensagem(e2, c));
    }
    case "lida": return mudarConversa(e, a.id, (c) => (c.naoLidas ? { ...c, naoLidas: 0 } : c));
    case "passar": {
      const c = e.conversas.find((x) => x.id === a.id);
      if (!c || !e.setores.some((s) => s.id === a.setorId)) return e;
      if (a.comResumo) {
        const { comResumo: _, ...semResumo } = a;
        return aplicar(aplicar(e, { tipo: "nota", id: a.id, texto: resumo(e, c) }, agora), semResumo, agora);
      }
      if (a.pessoaId === e.euId) {
        const e1 = mudarConversa(e, a.id, (x) => ({ ...x, setorId: a.setorId, passagem: null, responsavelId: a.pessoaId }));
        return aviso(e1, a.id, `${eu(e).nome} levou para ${nomeSetor(e, a.setorId)}`, agora);
      }
      const e2 = mudarConversa(e, a.id, (x) => ({
        ...x,
        passagem: { deSetorId: x.setorId, dePessoaId: x.responsavelId, paraSetorId: a.setorId, paraPessoaId: a.pessoaId, recado: a.recado.trim(), em: agora },
      }));
      const para = `${nomeSetor(e, a.setorId)}${a.pessoaId ? `, para ${nomePessoa(e, a.pessoaId)}` : ""}`;
      return aviso(e2, a.id, `${eu(e).nome} passou para ${para}${a.recado.trim() ? `: “${a.recado.trim()}”` : ""}`, agora);
    }
    case "assumir": {
      const p = eu(e);
      const e2 = mudarConversa(e, a.id, (c) => ({ ...c, setorId: setorAtual(c), passagem: null, responsavelId: p.id }));
      return aviso(e2, a.id, `${p.nome} assumiu a conversa`, agora);
    }
    case "etapa": {
      const nome = e.etapas.find((x) => x.id === a.etapaId)?.nome;
      if (!nome || e.conversas.find((c) => c.id === a.id)?.etapaId === a.etapaId) return e;
      return aviso(mudarConversa(e, a.id, (c) => ({ ...c, etapaId: a.etapaId })), a.id, `Etapa: ${nome}`, agora);
    }
    case "etiqueta": return mudarConversa(e, a.id, (c) => ({
      ...c,
      etiquetaIds: c.etiquetaIds.includes(a.etiquetaId) ? c.etiquetaIds.filter((x) => x !== a.etiquetaId) : [...c.etiquetaIds, a.etiquetaId],
    }));
    case "tese": return mudarConversa(e, a.id, (c) => ({ ...c, teseId: a.teseId, perguntaFeitaId: null, rascunho: null }));
    case "resposta": return mudarConversa(e, a.id, (c) => {
      const respostas = { ...c.respostas };
      if (a.texto.trim()) respostas[a.perguntaId] = a.texto.trim(); else delete respostas[a.perguntaId];
      return { ...c, respostas };
    });
    case "proximo": return mudarConversa(e, a.id, (c) => ({ ...c, proximo: { texto: a.texto.trim() || "Chamar de novo", em: a.em, automatico: false } }));
    case "sem_proximo": return mudarConversa(e, a.id, (c) => ({ ...c, proximo: null }));
    case "nota": {
      if (!a.texto.trim()) return e;
      const [e2, id] = novoId(e, "n");
      return mudarConversa(e2, a.id, (c) => ({ ...c, notas: [{ id, texto: a.texto.trim(), autor: eu(e).nome, em: agora }, ...c.notas] }));
    }
    case "proposta": {
      if (!(a.valor > 0)) return e;
      const e2 = mudarConversa(e, a.id, (c) => ({
        ...c,
        proposta: { valor: a.valor, forma: a.forma.trim(), situacao: "enviada", em: agora },
        etapaId: etapaDe(e, "proposta") ?? c.etapaId,
        proximo: { texto: "Perguntar o que decidiu sobre a proposta", em: diaAs(agora, e.diasPropostaParada, 9), automatico: true },
      }));
      return aviso(e2, a.id, `Proposta registrada: ${moeda(a.valor)}${a.forma.trim() ? `, ${a.forma.trim()}` : ""}`, agora);
    }
    case "documento": return mudarConversa(e, a.id, (c) => ({
      ...c, documentosOk: c.documentosOk.includes(a.documentoId) ? c.documentosOk.filter((x) => x !== a.documentoId) : [...c.documentosOk, a.documentoId],
    }));
    case "contrato_assinado": return mudarConversa(e, a.id, (c) => (c.ficha?.contrato
      ? { ...c, ficha: { ...c.ficha, contrato: { ...c.ficha.contrato, assinado: !c.ficha.contrato.assinado } } } : c));
    case "temperatura": return mudarConversa(e, a.id, (c) => ({ ...c, temperatura: a.valor }));
    case "robo": return mudarConversa(e, a.id, (c) => {
      if (!a.ligar) return { ...c, rascunho: null, roboParado: "alguém do escritório desligou" };
      if (c.ficha) return c;
      const n = { ...c, roboParado: null };
      return { ...n, rascunho: e.robo.rascunhos && esperandoDesde(c) !== null ? escreverRascunho(e, n) : null };
    });
    case "encerrar": {
      const e2 = mudarConversa(e, a.id, (c) => {
        const perdeu = !c.ficha && e.motivos.some((m) => m.nome === a.motivo);
        return {
          ...c, encerrada: { motivo: a.motivo, em: agora }, passagem: null, proximo: null, programadas: [], rascunho: null, naoLidas: 0,
          ...(perdeu ? { perda: a.motivo, etapaId: etapaDe(e, "nao") ?? c.etapaId, proposta: c.proposta && { ...c.proposta, situacao: "recusada" as const } } : {}),
        };
      });
      return aviso(e2, a.id, `${eu(e).nome} encerrou: ${a.motivo}`, agora);
    }
    case "reabrir": return aviso(mudarConversa(e, a.id, (c) => ({
      ...c, encerrada: null, perda: null, etapaId: c.perda ? etapaAberta(e) : c.etapaId,
    })), a.id, `${eu(e).nome} reabriu a conversa`, agora);
    case "virar_cliente": {
      const c = e.conversas.find((x) => x.id === a.id);
      if (!c || c.ficha) return e;
      const e2 = mudarConversa(e, a.id, (x) => ({
        ...x,
        rascunho: null,
        roboParado: "já é cliente",
        programadas: [],
        etapaId: etapaDe(e, "fechado") ?? x.etapaId,
        proposta: x.proposta && { ...x.proposta, situacao: "aceita" },
        proximo: { texto: "Conferir se o contrato foi assinado", em: diaAs(agora, 1, 9), automatico: false },
        ficha: {
          clienteDesde: new Date(agora).toLocaleDateString("pt-BR"), processo: null, andamento: null, proximaData: null, falta: null,
          contrato: { valor: x.proposta?.valor ?? null, forma: x.proposta?.forma ?? "", assinado: false },
          caso: teseDa(e, x)?.nome ?? "Assunto a definir",
        },
      }));
      return aviso(e2, a.id, "Fechou. Cliente, contrato e caso criados com os dados da conversa", agora);
    }
    case "nova_conversa": {
      const [e2, id] = novoId(e, "c");
      const setor = e.setores[0];
      const nova: Conversa = {
        id, nome: a.nome, telefone: `(00) 90000-${String(1000 + e2.contador).slice(-4)}`, origem: a.origem, criadaEm: agora,
        setorId: setor.id, responsavelId: null, passagem: null, teseId: null, respostas: {}, perguntaFeitaId: null,
        etapaId: e.etapas[0].id, etiquetaIds: [], proximo: null, programadas: [], proposta: null, temperatura: null, documentosOk: [], perda: null,
        encerrada: null, mensagens: [], notas: [], naoLidas: 0,
        rascunho: null, roboParado: null, ficha: null,
      };
      let e3 = aplicar({ ...e2, conversas: [nova, ...e2.conversas] }, { tipo: "receber", id, texto: a.texto, audio: a.audio }, agora);
      if (e.robo.boasVindas && e.robo.textoBoasVindas.trim()) {
        // A boa-vinda automática não conta como retorno: a pessoa continua esperando alguém.
        e3 = aviso(e3, id, `Boas-vindas do robô: “${e.robo.textoBoasVindas.trim()}”`, agora);
      }
      return e3;
    }
    case "ver_como": return e.pessoas.some((p) => p.id === a.pessoaId) ? { ...e, euId: a.pessoaId } : e;
    case "adiantar": return { ...e, adiantadoMs: e.adiantadoMs + a.ms };
    case "ajustar": return a.mudar(e);
    case "trocar_tudo": return a.estado;
    default: return e;
  }
}

/** Impede apagar algo que ainda está em uso. Devolve o motivo, ou null se pode apagar. */
export function motivoParaNaoApagar(e: EstadoCentral, tipo: "setor" | "pessoa" | "etapa" | "tese", id: string): string | null {
  const usa = (f: (c: Conversa) => boolean) => e.conversas.filter(f).length;
  const frase = (n: number) => `${n} ${n === 1 ? "conversa usa" : "conversas usam"}. Mude antes de apagar.`;
  if (tipo === "setor") {
    if (e.setores.length === 1) return "A central precisa de pelo menos um setor.";
    const n = usa((c) => c.setorId === id || c.passagem?.paraSetorId === id);
    return n ? frase(n) : null;
  }
  if (tipo === "pessoa") {
    if (e.pessoas.find((p) => p.id === id)?.gestora) return "A gestora não pode ser apagada.";
    if (id === e.euId) return "Você está vendo a central como esta pessoa.";
    const n = usa((c) => !c.encerrada && (c.responsavelId === id || c.passagem?.paraPessoaId === id));
    return n ? frase(n) : null;
  }
  if (tipo === "etapa") {
    if (e.etapas.length === 1) return "O funil precisa de pelo menos uma etapa.";
    const n = usa((c) => c.etapaId === id);
    return n ? frase(n) : null;
  }
  const n = usa((c) => c.teseId === id);
  return n ? frase(n) : null;
}

export function mover<T>(lista: T[], de: number, para: number): T[] {
  if (para < 0 || para >= lista.length) return lista;
  const r = [...lista]; const [x] = r.splice(de, 1); r.splice(para, 0, x); return r;
}

export function tempoCurto(ms: number): string {
  const m = Math.max(0, Math.floor(ms / MIN));
  if (m < 1) return "agora";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h${String(m % 60).padStart(2, "0")}` : `${h}h`;
  const d = Math.floor(ms / DIA);
  return `${d} ${d === 1 ? "dia" : "dias"}`;
}

export const quando = (t: number) => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const iniciais = (nome: string) => {
  const p = nome.replace(/\(.*\)/, "").trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};
const hora = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const diasEntre = (a: number, b: number) => Math.round((diaAs(b, 0, 0) - diaAs(a, 0, 0)) / DIA);
/** Dia em palavras, perto de hoje: hoje, amanhã, quinta, 05/01. */
export function dia(t: number, agora: number): string {
  const n = diasEntre(agora, t);
  if (n === 0) return "Hoje";
  if (n === 1) return "Amanhã";
  if (n === -1) return "Ontem";
  if (n > 1 && n < 7) { const s = new Date(t).toLocaleDateString("pt-BR", { weekday: "long" }).split("-")[0]; return s[0].toUpperCase() + s.slice(1); }
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
export const diaHora = (t: number, agora: number) => `${dia(t, agora)}, ${hora(t)}`;
export const horaCurta = (t: number, agora: number) => (diasEntre(agora, t) === 0 ? hora(t) : dia(t, agora).toLowerCase());

export type Tom = "ruim" | "agora" | "aviso" | "calmo";
/** A situação em poucas palavras, com a cor do ponto. */
export function estadoCurto(e: EstadoCentral, c: Conversa, agora: number): { tom: Tom; texto: string } {
  const s = situacao(e, c, agora);
  const espera = tempoCurto(agora - (esperandoDesde(c) ?? c.passagem?.em ?? agora));
  if (s === "sem_retorno") return { tom: "ruim", texto: `Sem retorno há ${espera}` };
  if (s === "responder") return { tom: "agora", texto: espera === "agora" ? "Chegou agora" : `Espera há ${espera}` };
  if (s === "chamar") return { tom: "aviso", texto: `${c.proximo!.em < agora ? "Era para" : "Chamar"} ${diaHora(c.proximo!.em, agora).toLowerCase()}` };
  if (s === "sem_proximo") return { tom: "aviso", texto: "Sem próximo contato" };
  if (s === "encerrada") return { tom: "calmo", texto: c.encerrada!.motivo };
  if (c.proposta?.situacao === "enviada" && agora - c.proposta.em >= e.diasPropostaParada * DIA) return { tom: "aviso", texto: "Proposta sem resposta" };
  return { tom: "calmo", texto: "Esperando a pessoa" };
}
