import { describe, expect, it } from "vitest";
import { agrupar, aplicar, diaAs, filtrar, motivoParaNaoApagar, mover, podeVer, SEM_FILTRO, situacao, tempoCurto, type Acao } from "./central";
import { estadoFicticio } from "./dados-ficticios";
import type { EstadoCentral } from "./tipos";

const AGORA = new Date(2026, 11, 28, 15, 0, 0).getTime();
const MIN = 60_000;
const c = (e: EstadoCentral, id: string) => e.conversas.find((x) => x.id === id)!;
const seq = (e: EstadoCentral, ...as: Acao[]) => as.reduce((x, a) => aplicar(x, a, AGORA), e);

describe("quem está sem retorno", () => {
  const e = estadoFicticio(AGORA);
  it("separa cada conversa inventada na situação certa", () => {
    const s = (id: string) => situacao(e, c(e, id), AGORA);
    expect([s("c-1"), s("c-2"), s("c-3"), s("c-4"), s("c-5"), s("c-6"), s("c-7"), s("c-8")]).toEqual(
      ["sem_retorno", "sem_retorno", "responder", "chamar", "esperando", "responder", "esperando", "encerrada"]);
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
      { tipo: "nota", id: "c-3", texto: "Ligar cedo" }, { tipo: "encerrar", id: "c-3", motivo: "Fechou contrato" });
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
