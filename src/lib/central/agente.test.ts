import { describe, expect, it } from "vitest";
import { acolhidaSegura, agenteNovo, alertaDaResposta, atendimentoNovo, avancar, configPadrao, custoReais, lerSemIA, mascarar, numero, pedidoIA, porQuePrecisaDoToque, receber, roteiroNovo, textoDaIA, textoDaProposta, validarConfig, validarLeitura, type Atendimento, type Contexto, type Roteiro, type TeseAgente } from "./agente";

// Tudo inventado: nenhum valor, pergunta ou texto daqui é do escritório.
const TESES: TeseAgente[] = [
  { id: "ipva", nome: "Isenção de IPVA", palavras: "ipva", perguntas: [{ id: "q1", texto: "É para você ou para alguém da família?" }, { id: "q2", texto: "Em qual estado?" }, { id: "q3", texto: "Quanto vale?" }] },
  { id: "mat", nome: "Salário-maternidade", palavras: "maternidade, grávida", perguntas: [{ id: "m1", texto: "Era MEI?" }, { id: "m2", texto: "As guias estão em dia?", se: { perguntaId: "m1", palavra: "MEI, sim" } }] },
];
const tabela: Roteiro = { ...roteiroNovo(), honorarios: "tabela", valor: 1000, forma: "em 2 vezes", textoHonorarios: "Fica em R$ 1.000,00, em 2 vezes.", contratoSozinha: true, explicacao: "O pedido é feito no estado.",
  alertas: [{ id: "a1", motivo: "Carro de outro estado", perguntaId: "q2", modo: "nao_tem", valor: "MT, Mato Grosso" }, { id: "a2", motivo: "Carro caro", perguntaId: "q3", modo: "acima", valor: "90 mil" }] };
const ctx = (p: Partial<Contexto["agente"]> = {}, r: Partial<Roteiro> = {}): Contexto => ({ agente: { ...configPadrao("comercial").agentes[0], responsavel: "a Dra. Fulana", ...p }, teses: TESES, roteiros: { ipva: { ...tabela, ...r } } });
const falar = (c: Contexto, at: Atendimento, ...ts: string[]) => ts.reduce((a, t) => receber(c, a, t), at);
const doAgente = (at: Atendimento) => at.falas.filter((f) => f.de === "agente").map((f) => f.texto);
const ultima = (at: Atendimento) => doAgente(at).at(-1);
const ateFicha = (c: Contexto) => falar(c, atendimentoNovo(), "Oi, vi sobre o IPVA", "Para o meu filho", "Mato Grosso", "80 mil");
const aceitar = (c: Contexto, at: Atendimento, valor = 1000, forma = "em 2 vezes") => avancar(c, at, { tipo: "aceitar_caso", valor, forma, texto: textoDaProposta(c.roteiros.ipva, valor, forma) });
const ateContrato = (c: Contexto, valor = 1000) => avancar(c, falar(c, aceitar(c, ateFicha(c), valor), "pode", "sim"), { tipo: "preencheu_dados" });

describe("da primeira mensagem à ficha", () => {
  it("se apresenta uma vez, acha o assunto e pergunta uma coisa por vez", () => {
    const at = falar(ctx(), atendimentoNovo(), "Oi, vi sobre o IPVA");
    expect(doAgente(at)).toEqual(["Oi! Aqui é a Clara, atendimento automático do escritório.", "É para você ou para alguém da família?"]);
    expect(ultima(falar(ctx(), at, "Para o meu filho"))).toBe("Em qual estado?");
  });
  it("monta a ficha, explica o caminho e espera a responsável, sem falar de valor", () => {
    const at = ateFicha(ctx());
    expect(at).toMatchObject({ etapa: "ficha", toque: "caso", respostas: { q1: "Para o meu filho", q2: "Mato Grosso", q3: "80 mil" } });
    expect(doAgente(at)).toContain("O pedido é feito no estado.");
    expect(doAgente(at).join(" ")).not.toContain("R$");
  });
  it("avisa uma vez só que está conferindo", () => {
    const c = ctx(), at = falar(c, ateFicha(c), "E aí?");
    expect(ultima(at)).toBe("Recebi. A Dra. Fulana está conferindo e eu te retorno por aqui.");
    expect(doAgente(falar(c, at, "Oi?"))).toHaveLength(doAgente(at).length);
  });
  it("pula a pergunta que não vale para a pessoa", () => {
    const c = ctx();
    expect(ultima(falar(c, atendimentoNovo(), "maternidade", "Não, carteira"))).toContain("Vou passar para a Dra. Fulana");
    expect(ultima(falar(c, atendimentoNovo(), "maternidade", "Era MEI"))).toBe("As guias estão em dia?");
  });
  it("chama uma pessoa quando não entende duas vezes", () => {
    const at = falar(ctx(), atendimentoNovo(), "bom dia", "então");
    expect(at.pessoa).toBe("Não entendeu a pessoa duas vezes");
  });
});

describe("quando ela para", () => {
  it.each([["tenho direito?", "Pergunta se tem direito"], ["quero falar com a advogada", "Pede uma pessoa ou uma ligação"], ["tenho audiência amanhã", "Fala de prazo, audiência ou intimação"]])("%s", (t, motivo) => {
    const c = ctx(), at = falar(c, atendimentoNovo(), "IPVA", t);
    expect(at.pessoa).toBe(motivo);
    expect(falar(c, at, "oi").falas.at(-1)).toEqual({ de: "pessoa", texto: "oi" });
  });
  it("não nega que é automático e volta para a mesma pergunta, sem gravar como resposta", () => {
    const at = falar(ctx(), atendimentoNovo(), "IPVA", "você é um robô?");
    expect(doAgente(at).slice(-2)).toEqual(["Sim, este é o atendimento automático do escritório. Se preferir falar com uma pessoa, é só me dizer.", "É para você ou para alguém da família?"]);
    expect(at.respostas).toEqual({});
  });
  it("não fala preço antes de o caso ser aceito", () => {
    expect(doAgente(falar(ctx(), atendimentoNovo(), "IPVA", "quanto custa?")).join(" ")).not.toMatch(/R\$|1\.000/);
  });
  it("respeita os sinais de alerta da tese", () => {
    expect(falar(ctx(), atendimentoNovo(), "IPVA", "Para mim", "Goiás").pessoa).toBe("Carro de outro estado");
    expect(falar(ctx(), atendimentoNovo(), "IPVA", "Para mim", "MT", "uns 95 mil")).toMatchObject({ pessoa: "Carro caro", teveAlerta: true });
  });
  it("devolvida, repete o que estava pendente", () => {
    const c = ctx(), at = falar(c, atendimentoNovo(), "IPVA", "me liga");
    expect(avancar(c, at, { tipo: "devolver" })).toMatchObject({ pessoa: null, perguntaId: "q1" });
  });
  it("desligada, no geral ou na tese, não escreve proposta nem pergunta", () => {
    expect(doAgente(falar(ctx({ ligado: false }), atendimentoNovo(), "IPVA"))).toEqual([]);
    expect(falar(ctx({}, { ligado: false }), atendimentoNovo(), "IPVA").pessoa).toContain("desligada em Isenção de IPVA");
  });
  it("agente de triagem só anota e passa", () => {
    const c = ctx({ ...agenteNovo("x", "fin", "Bia"), ligado: true });
    const at = falar(c, atendimentoNovo(), "Oi", "Queria a segunda via do boleto");
    expect(at).toMatchObject({ pessoa: "Pedido anotado, é com a equipe", teseId: null });
  });
});

describe("proposta e contrato", () => {
  it("só fala do valor depois do aceite e de a pessoa concordar em ouvir", () => {
    const c = ctx(), at = aceitar(c, ateFicha(c));
    expect(ultima(at)).toBe("Posso te explicar como funcionam os honorários?");
    expect(doAgente(at).join(" ")).not.toContain("R$");
    expect(doAgente(falar(c, at, "pode sim")).slice(-2)).toEqual(["Fica em R$ 1.000,00, em 2 vezes.", "Quer seguir com o escritório?"]);
  });
  it("dúvida ou recusa na proposta vai para uma pessoa", () => {
    const c = ctx(), at = falar(c, aceitar(c, ateFicha(c)), "pode");
    expect(falar(c, at, "e se eu não pagar a segunda?").pessoa).toBe("Tem dúvida sobre a proposta");
    expect(falar(c, at, "não, obrigado").pessoa).toBe("Não quis seguir com a proposta");
  });
  it("começa com o toque: contrato pronto não sai sozinho", () => {
    const c = ctx(), at = ateContrato(c);
    expect(at).toMatchObject({ etapa: "contrato", toque: "contrato" });
    expect(doAgente(at)).not.toContain("[link para assinar]");
    expect(avancar(c, at, { tipo: "liberar_contrato" })).toMatchObject({ etapa: "assinatura", toque: null });
  });
  it("sozinha, manda com o valor da tabela", () => {
    expect(ateContrato(ctx({ contrato: "sozinha" }))).toMatchObject({ etapa: "assinatura", toque: null });
  });
  it.each<[string, Partial<Roteiro>, number]>([["tese não liberada", { contratoSozinha: false }, 1000], ["valor diferente da tabela", {}, 900], ["você define o valor", { honorarios: "ela_define" }, 1000]])("mesmo sozinha, pede o toque: %s", (_, r, valor) => {
    const c = ctx({ contrato: "sozinha" }, r), at = ateContrato(c, valor);
    expect(at.toque).toBe("contrato");
    expect(porQuePrecisaDoToque(c, at).length).toBeGreaterThan(0);
  });
  it("mesmo sozinha, pede o toque se a conversa teve sinal de alerta", () => {
    const c = ctx({ contrato: "sozinha" });
    expect(avancar(c, { ...ateContrato(ctx()), etapa: "dados", toque: null, teveAlerta: true }, { tipo: "preencheu_dados" }).toque).toBe("contrato");
  });
  it("lembra uma vez, depois para; a responsável assina por último", () => {
    const c = ctx({ contrato: "sozinha" }), at = ateContrato(c);
    const l = avancar(c, at, { tipo: "passou_um_dia" });
    expect(l).toMatchObject({ lembrou: true, pessoa: null });
    expect(avancar(c, l, { tipo: "passou_um_dia" }).pessoa).toBe("Não respondeu ao lembrete");
    const a = avancar(c, at, { tipo: "pessoa_assinou" });
    expect(a.toque).toBe("assinar");
    expect(avancar(c, a, { tipo: "responsavel_assinou" })).toMatchObject({ etapa: "concluido", toque: null });
  });
  it("passo fora de hora não faz nada", () => {
    const c = ctx(), at = ateFicha(c);
    for (const tipo of ["liberar_contrato", "preencheu_dados", "pessoa_assinou", "responsavel_assinou", "devolver"] as const) expect(avancar(c, at, { tipo })).toBe(at);
  });
});

describe("travas em volta da IA", () => {
  it.each(["Você tem direito à isenção.", "Fica em R$ 500.", "Me manda o seu CPF", "Garantimos o resultado", "Veja em https://x.com", "Sai em 30 dias", "Tudo bem?", "Consigo um desconto"])("corta: %s", (t) => expect(acolhidaSegura(t)).toBe(""));
  it("deixa passar uma acolhida simples", () => expect(acolhidaSegura(" Entendi, imagino a preocupação. ")).toBe("Entendi, imagino a preocupação."));
  it("esconde número comprido e e-mail, mas não ano, valor ou idade", () => {
    expect(mascarar("meu cpf 123.456.789-00 e fone (00) 90000-0001, a@b.com")).toBe("meu cpf [número] e fone ([número], [e-mail]");
    expect(mascarar("carro 2020, vale R$ 80.000,00, tenho 45 anos")).toBe("carro 2020, vale R$ 80.000,00, tenho 45 anos");
  });
  it("o pedido não guarda a conversa na OpenAI e não leva honorários nem número", () => {
    const c = ctx(), p = pedidoIA(c, falar(c, atendimentoNovo(), "IPVA"), "meu cpf é 12345678900"), t = JSON.stringify(p);
    expect(p.store).toBe(false);
    expect(t).not.toContain("12345678900");
    expect(t).not.toMatch(/1\.000|em 2 vezes/);
  });
  it("descarta o que a IA inventar", () => {
    const l = validarLeitura({ tese_id: "outra", respostas: [{ pergunta_id: "q1", resposta: "Para mim" }, { pergunta_id: "zz", resposta: "x" }], quer: "talvez", chamar: " ", entendeu: true, acolhida: "Você tem direito" }, ctx());
    expect(l).toEqual({ teseId: null, respostas: { q1: "Para mim" }, quer: null, chamar: null, entendeu: true, acolhida: "" });
    expect(() => validarLeitura("oi", ctx())).toThrow("leitura_invalida");
  });
  it("com IA, aproveita várias respostas de uma vez e segue as mesmas regras", () => {
    const c = ctx();
    const at = receber(c, atendimentoNovo(), "IPVA do meu filho, carro de MT", { teseId: "ipva", respostas: { q1: "Meu filho", q2: "MT" }, quer: null, chamar: null, entendeu: true, acolhida: "" });
    expect(ultima(at)).toBe("Quanto vale?");
    expect(receber(c, at, "xx", { teseId: null, respostas: {}, quer: null, chamar: "Dúvida jurídica", entendeu: true, acolhida: "" }).pessoa).toBe("Dúvida jurídica");
  });
  it("lê o texto da Responses API", () => expect(textoDaIA({ output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "{}" }] }] })).toBe("{}"));
});

describe("contas e configuração", () => {
  it("entende valor escrito de vários jeitos", () => expect(["130 mil", "R$ 130.000,00", "130000", "uns 95,5 mil", "não sei"].map(numero)).toEqual([130000, 130000, 130000, 95500, null]));
  it("alerta em qualquer resposta", () => expect(alertaDaResposta({ ...roteiroNovo(), alertas: [{ id: "x", motivo: "M", perguntaId: "", modo: "tem", valor: "apreendido" }] }, { a: "foi apreendido" })?.motivo).toBe("M"));
  it("custo por resposta", () => expect(custoReais("gpt-6.1-terra", 6000, 500)).toBeCloseTo(0.0482, 3));
  it("duas teses na mesma frase: não escolhe", () => expect(lerSemIA(ctx(), atendimentoNovo(), "ipva e maternidade").teseId).toBeNull());
  it("recusa configuração torta", () => {
    const c = configPadrao("s");
    expect(validarConfig(c)).toBe(c);
    expect(() => validarConfig({ ...c, agentes: [...c.agentes, { ...c.agentes[0], id: "b" }] })).toThrow("Só pode haver uma agente por setor");
    expect(() => validarConfig({ ...c, agentes: [{ ...c.agentes[0], modelo: "outro" }] })).toThrow("Modelo");
    expect(() => validarConfig(null)).toThrow();
  });
});
