import { describe, expect, it } from "vitest";
import { agrupar, aplicar, ativas, diaAs, dividir, filtrar, motivoParaNaoApagar, mover, noHorario, podeVer, resumo, SEM_FILTRO, situacao, tempoCurto, type Acao } from "./central";
import { estadoFicticio } from "./dados-ficticios";
import { migrar } from "./migrar";
import { equipeAgora, hoje, resultados } from "./painel";
import type { EstadoCentral } from "./tipos";

const AGORA = new Date(2026, 11, 28, 15, 0, 0).getTime();
const MIN = 60_000;
const c = (e: EstadoCentral, id: string) => e.conversas.find((x) => x.id === id)!;
const seq = (e: EstadoCentral, ...as: Acao[]) => as.reduce((x, a) => aplicar(x, a, AGORA), e);

describe("quem está sem retorno", () => {
  const e = estadoFicticio(AGORA);
  it("separa cada conversa inventada na situação certa", () => {
    const s = (id: string) => situacao(e, c(e, id), AGORA);
    expect([s("c-1"), s("c-2"), s("c-3"), s("c-4"), s("c-5"), s("c-6"), s("c-7"), s("c-8"), s("c-9"), s("c-10")]).toEqual(
      ["sem_retorno", "sem_retorno", "responder", "chamar", "esperando", "responder", "esperando", "encerrada", "esperando", "esperando"]);
  });
  it("mostra o sem retorno primeiro, com quem espera há mais tempo no topo", () => {
    const g = agrupar(e, e.conversas, AGORA);
    expect(g[0].situacao).toBe("sem_retorno");
    expect(g[0].conversas.map((x) => x.id)).toEqual(["c-1", "c-2"]);
  });
  it("vira sem retorno quando passa o prazo do setor", () => {
    expect(situacao(e, c(e, "c-3"), AGORA + 10 * MIN)).toBe("responder");
    expect(situacao(e, c(e, "c-3"), AGORA + 11 * MIN)).toBe("sem_retorno");
  });
  it("conta a espera desde a primeira mensagem sem resposta, não da última", () => {
    const e2 = aplicar(e, { tipo: "receber", id: "c-2", texto: "Oi?" }, AGORA);
    expect(situacao(e2, c(e2, "c-2"), AGORA)).toBe("sem_retorno");
  });
});

describe("responder", () => {
  it("tira do vermelho, assume quem respondeu e já marca o próximo contato", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "enviar", id: "c-2", texto: " Ouvi o seu áudio. " }, AGORA);
    const x = c(e, "c-2");
    expect(x.mensagens.at(-1)).toMatchObject({ de: "escritorio", texto: "Ouvi o seu áudio.", autor: "Juliana" });
    expect(x.proximo).toMatchObject({ em: diaAs(AGORA, 2, 9), automatico: true });
    expect([situacao(e, x, AGORA), x.naoLidas]).toEqual(["esperando", 0]);
  });
  it("não envia mensagem vazia", () => {
    const e = estadoFicticio(AGORA);
    expect(aplicar(e, { tipo: "enviar", id: "c-2", texto: "   " }, AGORA)).toBe(e);
  });
  it("mantém a data que a pessoa do escritório marcou", () => {
    const e = seq(estadoFicticio(AGORA), { tipo: "proximo", id: "c-3", texto: "Ligar", em: diaAs(AGORA, 5, 10) }, { tipo: "enviar", id: "c-3", texto: "Oi" });
    expect(c(e, "c-3").proximo).toMatchObject({ texto: "Ligar", automatico: false });
  });
});

describe("passar de setor", () => {
  const p = { tipo: "passar", id: "c-3", setorId: "analise", pessoaId: "caio", recado: "Ver laudo" } as const;
  it("continua com quem passou até alguém assumir", () => {
    const e = aplicar(estadoFicticio(AGORA), p, AGORA);
    expect(c(e, "c-3")).toMatchObject({ responsavelId: "gestora", setorId: "comercial" });
    const e2 = seq(e, { tipo: "ver_como", pessoaId: "caio" }, { tipo: "assumir", id: "c-3" });
    expect(c(e2, "c-3")).toMatchObject({ responsavelId: "caio", setorId: "analise", passagem: null });
  });
  it("não zera a espera: volta para o vermelho se ninguém assumir no prazo", () => {
    let e = aplicar(estadoFicticio(AGORA), { tipo: "enviar", id: "c-3", texto: "Vou ver com a equipe" }, AGORA);
    e = aplicar(e, p, AGORA);
    expect(situacao(e, c(e, "c-3"), AGORA + 59 * MIN)).toBe("responder");
    expect(situacao(e, c(e, "c-3"), AGORA + 60 * MIN)).toBe("sem_retorno");
  });
  it("quem responde uma conversa passada fica com ela", () => {
    const e = seq(estadoFicticio(AGORA), p, { tipo: "ver_como", pessoaId: "caio" }, { tipo: "enviar", id: "c-3", texto: "Olá" });
    expect(c(e, "c-3")).toMatchObject({ responsavelId: "caio", setorId: "analise", passagem: null });
  });
  it("passar para mim mesma já assume", () => {
    const e = aplicar(estadoFicticio(AGORA), { ...p, pessoaId: "gestora" }, AGORA);
    expect(c(e, "c-3")).toMatchObject({ responsavelId: "gestora", setorId: "analise", passagem: null });
  });
});

describe("cada pessoa vê o seu setor", () => {
  it("a gestora vê tudo; a equipe vê o próprio setor e o que passaram para ela", () => {
    const e = estadoFicticio(AGORA);
    expect(e.conversas.every((x) => podeVer(e, x))).toBe(true);
    const caio = aplicar(e, { tipo: "ver_como", pessoaId: "caio" }, AGORA);
    expect(filtrar(caio, SEM_FILTRO).map((x) => x.id)).toEqual(["c-1", "c-7"]);
  });
  it("busca sem ligar para acento e procura dentro das mensagens", () => {
    const e = estadoFicticio(AGORA);
    expect(filtrar(e, { ...SEM_FILTRO, busca: "lucia" }).map((x) => x.id)).toEqual(["c-3"]);
    expect(filtrar(e, { ...SEM_FILTRO, busca: "PERICIA" }).map((x) => x.id)).toEqual(["c-6"]);
  });
});

describe("robô simulado", () => {
  it("guarda a resposta e escreve a próxima pergunta, sem enviar", () => {
    let e = aplicar(estadoFicticio(AGORA), { tipo: "aprovar_rascunho", id: "c-3", texto: "Entendi. O veículo está registrado em qual estado?" }, AGORA);
    const antes = c(e, "c-3").mensagens.length;
    e = aplicar(e, { tipo: "receber", id: "c-3", texto: "Mato Grosso" }, AGORA);
    const x = c(e, "c-3");
    expect(x.respostas.ipva3).toBe("Mato Grosso");
    expect(x.rascunho).toEqual({ texto: "Entendi. Qual é o modelo e o ano do carro?", perguntaId: "ipva4" });
    expect(x.mensagens.length).toBe(antes + 1);
  });
  it("fecha com o texto final quando acabam as perguntas", () => {
    let e = seq(estadoFicticio(AGORA), { tipo: "resposta", id: "c-3", perguntaId: "ipva3", texto: "MT" }, { tipo: "resposta", id: "c-3", perguntaId: "ipva4", texto: "2020" });
    e = aplicar(e, { tipo: "receber", id: "c-3", texto: "Mais alguma coisa?" }, AGORA);
    expect(c(e, "c-3").rascunho?.texto).toBe(e.robo.textoFim);
  });
  it.each([["Quais são os honorários?", "honorários"], ["Quanto custa?", "quanto custa"], ["Quero falar com a advogada", "advogada"]])("para e chama uma pessoa: %s", (texto, palavra) => {
    const x = c(aplicar(estadoFicticio(AGORA), { tipo: "receber", id: "c-3", texto }, AGORA), "c-3");
    expect(x.rascunho).toBeNull();
    expect(x.roboParado).toContain(palavra);
  });
  it("para no primeiro áudio e nunca responde quem já é cliente", () => {
    const e = seq(estadoFicticio(AGORA), { tipo: "receber", id: "c-3", texto: "Áudio", audio: true }, { tipo: "receber", id: "c-6", texto: "Oi" });
    expect(c(e, "c-3")).toMatchObject({ rascunho: null, roboParado: "a pessoa mandou áudio" });
    expect(c(e, "c-6").rascunho).toBeNull();
  });
  it("não escreve nada quando está desligado", () => {
    const e = seq(estadoFicticio(AGORA), { tipo: "ajustar", mudar: (x) => ({ ...x, robo: { ...x.robo, rascunhos: false } }) }, { tipo: "receber", id: "c-3", texto: "MT" });
    expect(c(e, "c-3").rascunho).toBeNull();
  });
  it("lead novo chega com a tese descoberta e continua esperando uma pessoa", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "nova_conversa", nome: "Ana Teste", texto: "Estou grávida", origem: "Site" }, AGORA);
    const x = e.conversas[0];
    expect(x).toMatchObject({ teseId: "maternidade", etapaId: "novo", responsavelId: null });
    expect(x.rascunho?.perguntaId).toBe("mat1");
    expect(situacao(e, x, AGORA + 15 * MIN)).toBe("sem_retorno");
  });
  it("duas teses possíveis: não escolhe", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "nova_conversa", nome: "Ana Teste", texto: "multa e ipva", origem: "Site" }, AGORA);
    expect(e.conversas[0].teseId).toBeNull();
  });
});

describe("andamento da conversa", () => {
  it("etapa, etiqueta, nota, encerrar e a pessoa voltar a escrever", () => {
    let e = seq(estadoFicticio(AGORA), { tipo: "etapa", id: "c-3", etapaId: "proposta" }, { tipo: "etiqueta", id: "c-3", etiquetaId: "urgente" },
      { tipo: "nota", id: "c-3", texto: "Ligar cedo" }, { tipo: "encerrar", id: "c-3", motivo: "Assunto resolvido" });
    expect(c(e, "c-3")).toMatchObject({ etapaId: "proposta", etiquetaIds: ["indicacao", "urgente"], proximo: null });
    expect(situacao(e, c(e, "c-3"), AGORA)).toBe("encerrada");
    e = aplicar(e, { tipo: "receber", id: "c-3", texto: "Oi de novo" }, AGORA);
    expect(situacao(e, c(e, "c-3"), AGORA)).toBe("responder");
  });
  it("sem próximo contato marcado, a conversa aparece como pendência", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "sem_proximo", id: "c-5" }, AGORA);
    expect(situacao(e, c(e, "c-5"), AGORA)).toBe("sem_proximo");
  });
  it("virar cliente leva as respostas e cala o robô", () => {
    const e = seq(estadoFicticio(AGORA), { tipo: "virar_cliente", id: "c-3" }, { tipo: "receber", id: "c-3", texto: "Obrigada" });
    expect(c(e, "c-3").ficha).not.toBeNull();
    expect(c(e, "c-3").respostas.ipva1).toBe("Para o meu filho");
    expect(c(e, "c-3").rascunho).toBeNull();
  });
});

describe("mensagens curtas, áudio e arquivos", () => {
  it("linha em branco separa em mensagens; quebra simples não", () => {
    expect(dividir("Oi!\n\nTudo bem?\n \n\nMe conta\no que houve ")).toEqual(["Oi!", "Tudo bem?", "Me conta\no que houve"]);
    const e = aplicar(estadoFicticio(AGORA), { tipo: "enviar", id: "c-3", texto: "Oi!\n\nTudo bem?" }, AGORA);
    expect(c(e, "c-3").mensagens.slice(-2).map((m) => m.texto)).toEqual(["Oi!", "Tudo bem?"]);
  });
  it("a busca acha palavra dita no áudio", () => {
    expect(filtrar(estadoFicticio(AGORA), { ...SEM_FILTRO, busca: "recibo" }).map((x) => x.id)).toEqual(["c-2"]);
  });
  it("foto não vira resposta da pergunta, e o robô agradece antes de seguir", () => {
    let e = aplicar(estadoFicticio(AGORA), { tipo: "aprovar_rascunho", id: "c-3", texto: "Qual estado?" }, AGORA);
    e = aplicar(e, { tipo: "receber", id: "c-3", texto: "laudo.jpg", formato: "foto" }, AGORA);
    expect(c(e, "c-3").respostas.ipva3).toBeUndefined();
    expect(c(e, "c-3").rascunho?.texto).toMatch(/^Recebi, obrigada\. O veículo/);
  });
  it("resumo leva respostas e o que falta, e vai nas notas ao passar", () => {
    const e = estadoFicticio(AGORA);
    expect(resumo(e, c(e, "c-1"))).toContain("Falta receber: Documento com foto, Certidão de nascimento.");
    const e2 = aplicar(e, { tipo: "passar", id: "c-3", setorId: "analise", pessoaId: "caio", recado: "", comResumo: true }, AGORA);
    expect(c(e2, "c-3").notas[0].texto).toContain("Isenção de IPVA");
    expect(c(e2, "c-3").passagem?.paraPessoaId).toBe("caio");
  });
});

describe("mensagem programada", () => {
  const DIA = 24 * 60 * MIN;
  const base = () => aplicar(estadoFicticio(AGORA), { tipo: "enviar", id: "c-3", texto: "Oi" }, AGORA);
  it("só sai no horário permitido", () => {
    const e = estadoFicticio(AGORA);
    expect(noHorario(e, diaAs(AGORA, 0, 21))).toBe(diaAs(AGORA, 1, 8));
    expect(noHorario(e, diaAs(AGORA, 1, 5))).toBe(diaAs(AGORA, 1, 8));
    expect(noHorario(e, AGORA)).toBe(AGORA);
  });
  it("sai na hora, uma vez só, e depois deixa a retomada marcada", () => {
    let e = aplicar(base(), { tipo: "programar", id: "c-3", itens: [{ texto: "Conseguiu ver?", em: diaAs(AGORA, 1, 9) }] }, AGORA);
    expect([situacao(e, c(e, "c-3"), AGORA), c(e, "c-3").proximo]).toEqual(["esperando", null]);
    expect(aplicar(e, { tipo: "relogio" }, AGORA + 60 * MIN)).toBe(e);
    e = aplicar(aplicar(e, { tipo: "relogio" }, AGORA + DIA), { tipo: "relogio" }, AGORA + DIA);
    expect(c(e, "c-3").mensagens.filter((m) => m.texto === "Conseguiu ver?")).toHaveLength(1);
    expect(c(e, "c-3").proximo?.automatico).toBe(true);
  });
  it("se a pessoa responde, para tudo; dá para programar de novo", () => {
    let e = aplicar(base(), { tipo: "programar_retornos", id: "c-3" }, AGORA);
    expect(ativas(c(e, "c-3")).map((p) => p.em)).toEqual([diaAs(AGORA, 1, 9), diaAs(AGORA, 3, 9)]);
    e = aplicar(e, { tipo: "receber", id: "c-3", texto: "Oi, vi agora" }, AGORA);
    e = aplicar(e, { tipo: "relogio" }, AGORA + 10 * DIA);
    expect(c(e, "c-3").mensagens.at(-1)?.texto).toBe("Oi, vi agora");
    expect(ativas(c(e, "c-3"))).toHaveLength(0);
    e = aplicar(e, { tipo: "retomar_programadas", id: "c-3" }, AGORA + 10 * DIA);
    expect(ativas(c(e, "c-3")).map((p) => p.em)).toEqual([diaAs(AGORA, 11, 9), diaAs(AGORA, 13, 9)]);
  });
  it("cliente não recebe retorno de venda, e encerrar apaga o que estava programado", () => {
    const e = estadoFicticio(AGORA);
    expect(aplicar(e, { tipo: "programar_retornos", id: "c-7" }, AGORA)).toBe(e);
    expect(c(aplicar(e, { tipo: "encerrar", id: "c-10", motivo: "Desistiu" }, AGORA), "c-10").programadas).toEqual([]);
  });
});

describe("proposta até virar cliente", () => {
  it("registrar muda a etapa e marca a cobrança da resposta", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "proposta", id: "c-3", valor: 1000, forma: "em 2 vezes" }, AGORA);
    expect(c(e, "c-3")).toMatchObject({ etapaId: "proposta", proposta: { valor: 1000, situacao: "enviada" }, proximo: { em: diaAs(AGORA, 2, 9) } });
    expect(aplicar(e, { tipo: "proposta", id: "c-3", valor: 0, forma: "" }, AGORA)).toBe(e);
  });
  it("aceitou: cliente, contrato e caso saem com os mesmos dados", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "virar_cliente", id: "c-4" }, AGORA);
    expect(c(e, "c-4")).toMatchObject({ etapaId: "fechado", proposta: { situacao: "aceita" }, ficha: { contrato: { valor: 1000, forma: "em 2 vezes", assinado: false }, caso: "Conta de aplicativo bloqueada" } });
  });
  it("não quis: guarda o motivo; se escrever de novo, volta para o funil", () => {
    let e = aplicar(estadoFicticio(AGORA), { tipo: "encerrar", id: "c-4", motivo: "Achou o valor alto" }, AGORA);
    expect(c(e, "c-4")).toMatchObject({ perda: "Achou o valor alto", etapaId: "nao", proposta: { situacao: "recusada" } });
    e = aplicar(e, { tipo: "receber", id: "c-4", texto: "Mudei de ideia" }, AGORA);
    expect(c(e, "c-4")).toMatchObject({ perda: null, etapaId: "conversa", encerrada: null });
  });
});

describe("robô por tese", () => {
  const comCondicao = (e: EstadoCentral): EstadoCentral => ({ ...e, teses: e.teses.map((t) => (t.id === "ipva" ? { ...t, perguntas: t.perguntas.map((p) => (p.id === "ipva3" ? { ...p, se: { perguntaId: "ipva1", palavra: "filho, filha" } } : p)) } : t)) });
  it("pergunta que só vale em alguns casos é pulada nos outros", () => {
    const e = comCondicao(estadoFicticio(AGORA));
    const r = (resposta: string) => c(seq(e, { tipo: "resposta", id: "c-3", perguntaId: "ipva1", texto: resposta }, { tipo: "receber", id: "c-3", texto: "ok" }), "c-3").rascunho?.perguntaId;
    expect([r("Para o meu filho"), r("Para mim")]).toEqual(["ipva3", "ipva4"]);
  });
  it("desliga na conversa ou na tese, e liga de novo", () => {
    const e = aplicar(estadoFicticio(AGORA), { tipo: "robo", id: "c-3", ligar: false }, AGORA);
    expect(c(e, "c-3").rascunho).toBeNull();
    expect(c(aplicar(e, { tipo: "robo", id: "c-3", ligar: true }, AGORA), "c-3").rascunho?.perguntaId).toBe("ipva3");
    const e2 = seq(estadoFicticio(AGORA), { tipo: "ajustar", mudar: (x) => ({ ...x, teses: x.teses.map((t) => ({ ...t, robo: false })) }) }, { tipo: "receber", id: "c-3", texto: "MT" });
    expect(c(e2, "c-3").rascunho).toBeNull();
  });
});

describe("hoje, resultados e equipe", () => {
  it("cada pessoa aparece uma vez só, começando por quem está sem retorno", () => {
    const h = hoje(estadoFicticio(AGORA), AGORA);
    expect(h.grupos.map((g) => [g.id, g.conversas.map((x) => x.id)])).toEqual([
      ["sem_retorno", ["c-1", "c-2"]], ["responder", ["c-6", "c-3"]], ["chamar", ["c-4"]], ["propostas", ["c-9"]]]);
    expect([h.total, h.primeira?.id, h.propostas, h.programadas.length]).toEqual([6, "c-1", { quantas: 2, valor: 2200 }, 1]);
  });
  it("quem recebe uma conversa vê primeiro o que passaram para ela", () => {
    const h = hoje(aplicar(estadoFicticio(AGORA), { tipo: "ver_como", pessoaId: "caio" }, AGORA), AGORA);
    expect(h.grupos[0]).toMatchObject({ id: "para_mim", conversas: [{ id: "c-1" }] });
  });
  it("os resultados somam igual por tese, por origem e no total", () => {
    const e = estadoFicticio(AGORA);
    for (const dias of [7, 30, null]) {
      const r = resultados(e, AGORA, dias);
      const soma = (l: { leads: number; fechados: number }[]) => [l.reduce((s, x) => s + x.leads, 0), l.reduce((s, x) => s + x.fechados, 0)];
      expect(soma(r.porTese)).toEqual([r.leads, r.fechados]);
      expect(soma(r.porOrigem)).toEqual([r.leads, r.fechados]);
    }
    expect(resultados(e, AGORA, null).leads).toBe(e.historico.length + e.conversas.length);
    expect(equipeAgora(e, AGORA).find((p) => p.id === "gestora")).toMatchObject({ semRetorno: 2 });
  });
  it("quem só acompanha não consegue enviar nem programar", () => {
    let e = aplicar(estadoFicticio(AGORA), { tipo: "ajustar", mudar: (x) => ({ ...x, pessoas: x.pessoas.map((p) => (p.id === "tania" ? { ...p, responde: false } : p)) }) }, AGORA);
    e = aplicar(e, { tipo: "ver_como", pessoaId: "tania" }, AGORA);
    expect(aplicar(e, { tipo: "enviar", id: "c-3", texto: "Oi" }, AGORA)).toBe(e);
    expect(aplicar(e, { tipo: "programar", id: "c-3", itens: [{ texto: "Oi", em: AGORA + MIN }] }, AGORA)).toBe(e);
  });
});

describe("quem já mexeu na primeira versão", () => {
  it("não perde o que mudou e ganha o que é novo", () => {
    const novo = estadoFicticio(AGORA);
    const antigo = JSON.parse(JSON.stringify(novo));
    antigo.versao = 1; antigo.conversas.length = 8;
    for (const k of ["motivos", "arquivos", "horario", "historico", "diasPropostaParada"]) delete antigo[k];
    for (const x of antigo.conversas) for (const k of ["criadaEm", "programadas", "proposta", "temperatura", "documentosOk", "perda"]) delete x[k];
    for (const t of antigo.teses) { delete t.robo; delete t.documentos; delete t.retornos; }
    for (const p of antigo.pessoas) delete p.responde;
    antigo.setores[0].nome = "Recepção"; antigo.teses.push({ id: "minha", nome: "Tese dela", palavras: "", perguntas: [] });
    const e = migrar(antigo, novo);
    expect([e.versao, e.setores[0].nome, e.conversas.length]).toEqual([novo.versao, "Recepção", 10]);
    expect(e.teses.find((t) => t.id === "minha")).toMatchObject({ robo: true, documentos: [] });
    expect(e.pessoas.every((p) => p.responde)).toBe(true);
    expect(hoje(e, AGORA).total).toBeGreaterThan(0);
    expect(resultados(e, AGORA, 30).leads).toBeGreaterThan(0);
    expect(c(aplicar(e, { tipo: "receber", id: "c-3", texto: "Oi" }, AGORA), "c-3").programadas).toEqual([]);
  });
});

describe("ajustes", () => {
  it("não deixa apagar o que está em uso", () => {
    const e = estadoFicticio(AGORA);
    expect(motivoParaNaoApagar(e, "setor", "comercial")).toMatch(/usam/);
    expect(motivoParaNaoApagar(e, "pessoa", "gestora")).toMatch(/gestora/);
    expect(motivoParaNaoApagar(e, "etapa", "novo")).toBeNull();
    expect(motivoParaNaoApagar(e, "tese", "maternidade")).toMatch(/usa/);
  });
  it("muda a ordem e formata o tempo", () => {
    expect(mover([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    expect(mover([1, 2], 0, -1)).toEqual([1, 2]);
    expect([tempoCurto(0), tempoCurto(35 * MIN), tempoCurto(100 * MIN), tempoCurto(48 * 60 * MIN)]).toEqual(["agora", "35 min", "1h40", "2 dias"]);
  });
});
