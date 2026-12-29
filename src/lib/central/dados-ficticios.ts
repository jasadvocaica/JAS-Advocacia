import type { Conversa, EstadoCentral, LeadAntigo, Mensagem } from "./tipos";
import { diaAs } from "./central";

/**
 * Dados INVENTADOS para o teste da central. Nenhum nome, telefone ou caso é de pessoa real.
 * O DDD 00 não existe, então nenhum número daqui pode receber mensagem.
 */
const MIN = 60_000;
const H = 60 * MIN;
export const VERSAO_CENTRAL = 2;

type Fala = [de: "p" | "e" | "a", minutosAtras: number, texto: string, tipo?: "audio" | "foto" | "documento", transcricao?: string];

/** Leads antigos inventados, só para a tela de resultados ter o que somar. */
function historicoFicticio(agora: number): LeadAntigo[] {
  const teses = ["ipva", "veiculo", "maternidade", "aplicativo", "ipva", "acidente", "veiculo", "maternidade"];
  const origens = ["Instagram", "TikTok", "Instagram", "Indicação", "Instagram", "Site", "TikTok"];
  const perdas = ["Não respondeu mais", "Achou o valor alto", "Não respondeu mais", "Não tem o direito"];
  return Array.from({ length: 28 }, (_, i) => {
    const fechado = i % 7 === 0 || i % 7 === 3, proposta = fechado || i % 7 === 5;
    return {
      em: agora - (2 + i * 2) * 24 * H, teseId: teses[i % teses.length], origem: origens[i % origens.length], proposta, fechado,
      valor: fechado ? 800 + (i % 3) * 200 : 0, perda: fechado ? null : perdas[i % perdas.length], minutosResposta: 4 + ((i * 7) % 40),
    };
  });
}

export function estadoFicticio(agora: number): EstadoCentral {
  let n = 100;
  const falas = (autor: string, lista: Fala[]): Mensagem[] => lista.map(([de, min, texto, tipo = "texto" as const, transcricao]) => ({
    id: `m-${++n}`, de: de === "p" ? "pessoa" : de === "e" ? "escritorio" : "aviso",
    tipo, texto, ...(transcricao ? { transcricao } : {}), em: agora - min * MIN, ...(de === "e" ? { autor } : {}),
  }));
  const base = (c: Partial<Conversa> & Pick<Conversa, "id" | "nome" | "mensagens">): Conversa => ({
    telefone: `(00) 90000-00${c.id.slice(2).padStart(2, "0")}`, criadaEm: c.mensagens[0]?.em ?? agora,
    programadas: [], proposta: null, temperatura: null, documentosOk: [], perda: null, origem: "Instagram", setorId: "comercial", responsavelId: "gestora",
    passagem: null, teseId: null, respostas: {}, perguntaFeitaId: null, etapaId: "conversa", etiquetaIds: [], proximo: null,
    encerrada: null, notas: [], naoLidas: 0, rascunho: null, roboParado: null, ficha: null, ...c,
  });

  const docs = (p: string, nomes: string[]) => nomes.map((texto, i) => ({ id: `${p}-d${i + 1}`, texto }));
  const RETORNOS = (p: string) => [
    { id: `${p}-r1`, dias: 1, texto: "Oi! Conseguiu ver a minha mensagem? Se preferir, pode responder por áudio." },
    { id: `${p}-r2`, dias: 3, texto: "Passando para saber se você quer seguir com o atendimento. Fico à disposição por aqui." },
  ];

  return {
    versao: VERSAO_CENTRAL, adiantadoMs: 0, contador: 1000, euId: "gestora", diasParaRetomar: 2, diasPropostaParada: 2, horario: { das: 8, ate: 18 },
    pessoas: [
      { id: "gestora", nome: "Juliana", gestora: true, setorIds: ["comercial", "analise", "cliente", "financeiro"], responde: true },
      { id: "tania", nome: "Tânia (inventada)", gestora: false, setorIds: ["comercial", "cliente"], responde: true },
      { id: "caio", nome: "Caio (inventado)", gestora: false, setorIds: ["analise", "financeiro"], responde: true },
    ],
    setores: [
      { id: "comercial", nome: "Comercial", prazoMin: 15 },
      { id: "analise", nome: "Análise Jurídica", prazoMin: 60 },
      { id: "cliente", nome: "Central do Cliente", prazoMin: 240 },
      { id: "financeiro", nome: "Financeiro", prazoMin: 240 },
    ],
    etapas: [
      { id: "novo", nome: "Novo" }, { id: "conversa", nome: "Em conversa" }, { id: "proposta", nome: "Proposta enviada", papel: "proposta" },
      { id: "fechado", nome: "Fechado", papel: "fechado" }, { id: "nao", nome: "Não seguiu", papel: "nao" },
    ],
    etiquetas: [
      { id: "post", nome: "POST" }, { id: "indicacao", nome: "INDICAÇÃO" }, { id: "documentos", nome: "FALTA DOCUMENTO" },
      { id: "urgente", nome: "URGENTE" }, { id: "followup", nome: "FOLLOW-UP" },
    ],
    teses: [
      { id: "maternidade", nome: "Salário-maternidade", palavras: "maternidade, bebê, grávida, gestante, parto, licença", robo: true, perguntas: [
        { id: "mat1", texto: "Seu bebê já nasceu ou você ainda está grávida?" },
        { id: "mat2", texto: "Você trabalhava de carteira assinada, era MEI, pagava o INSS por conta ou estava sem trabalhar?" },
        { id: "mat3", texto: "Você já fez o pedido no INSS?" },
        { id: "mat4", texto: "Pode me mandar uma foto da resposta do INSS?" },
      ], documentos: docs("mat", ["Documento com foto", "Certidão de nascimento", "Resposta do INSS"]), retornos: RETORNOS("mat") },
      { id: "ipva", nome: "Isenção de IPVA", palavras: "ipva, autismo, autista, isenção do carro", robo: true, perguntas: [
        { id: "ipva1", texto: "A isenção seria para você ou para alguém da família?" },
        { id: "ipva2", texto: "Já tem o laudo?" },
        { id: "ipva3", texto: "O veículo está registrado em qual estado?" },
        { id: "ipva4", texto: "Qual é o modelo e o ano do carro?" },
      ], documentos: docs("ipv", ["Documento com foto", "Laudo", "Documento do veículo"]), retornos: RETORNOS("ipv") },
      { id: "veiculo", nome: "Veículo não transferido", palavras: "vendi, transferência, transferiu, multa, multas, moto", robo: true, perguntas: [
        { id: "vei1", texto: "Faz quanto tempo que você vendeu?" },
        { id: "vei2", texto: "Estão chegando multas ou débitos?" },
        { id: "vei3", texto: "Você tem algum comprovante da venda?" },
      ], documentos: docs("vei", ["Documento com foto", "Comprovante da venda", "Multas recebidas"]), retornos: RETORNOS("vei") },
      { id: "aplicativo", nome: "Conta de aplicativo bloqueada", palavras: "uber, 99, indrive, aplicativo, bloqueada, bloqueio, bloquearam", robo: true, perguntas: [
        { id: "app1", texto: "Qual foi o motivo que o aplicativo informou?" },
        { id: "app2", texto: "Você fez recurso? O que responderam?" },
        { id: "app3", texto: "Há quanto tempo você rodava?" },
      ], documentos: docs("apl", ["Documento com foto", "Aviso de bloqueio", "Histórico de corridas"]), retornos: RETORNOS("apl") },
      { id: "acidente", nome: "Auxílio-acidente", palavras: "acidente, sequela", robo: true, perguntas: [
        { id: "aci1", texto: "Que tipo de acidente foi e em que ano?" },
        { id: "aci2", texto: "Ficou alguma limitação para o seu trabalho?" },
        { id: "aci3", texto: "Na época, você trabalhava de carteira assinada?" },
      ], documentos: docs("aci", ["Documento com foto", "Exames e laudos", "Carteira de trabalho"]), retornos: RETORNOS("aci") },
    ],
    prontas: [
      { id: "r1", titulo: "Primeira mensagem", texto: "Oi, tudo bem? Aqui é do escritório. Me conta o que está acontecendo, que eu te ajudo por aqui. Pode mandar áudio, se preferir." },
      { id: "r2", titulo: "Pedir documentos", texto: "Pode me mandar por aqui uma foto do seu documento e do comprovante de endereço?" },
      { id: "r3", titulo: "Vou analisar", texto: "Obrigada pelas informações! Vou passar o seu caso para análise e te retorno por aqui." },
    ],
    motivos: ["Achou o valor alto", "Não tem o direito", "Fechou com outro escritório", "Desistiu", "Não respondeu mais"].map((nome, i) => ({ id: `mo${i + 1}`, nome })),
    arquivos: ["Lista de documentos.pdf", "Modelo de procuração.pdf", "Proposta.pdf"].map((nome, i) => ({ id: `ar${i + 1}`, nome })),
    robo: {
      rascunhos: true, boasVindas: true, pararNoAudio: true,
      textoBoasVindas: "Oi! Recebemos a sua mensagem e já vamos te atender por aqui.",
      palavrasParaPessoa: "honorários, valor, quanto custa, preço, tenho direito, advogada, atendente, robô",
      textoFim: "Obrigada pelas informações! Vou passar o seu caso para análise e te retorno por aqui.",
    },
    conversas: [
      base({
        id: "c-1", nome: "Rita Moraes", teseId: "maternidade", respostas: { mat1: "Já nasceu, em maio", mat2: "Era MEI", mat3: "Pedi e negaram" },
        etiquetaIds: ["post"], naoLidas: 1, documentosOk: ["mat-d3"], temperatura: "quente", roboParado: "a pessoa falou em “tenho direito”",
        mensagens: falas("Juliana", [
          ["p", 190, "Oi, vi o post de vocês sobre salário-maternidade"], ["e", 186, "Oi, tudo bem? Seu bebê já nasceu ou você ainda está grávida?"],
          ["p", 180, "Já nasceu, em maio"], ["e", 178, "Entendi. Você trabalhava de carteira assinada, era MEI, pagava o INSS por conta ou estava sem trabalhar?"],
          ["p", 171, "Era MEI. Pedi e negaram"], ["p", 101, "Carta do INSS.jpg", "foto"], ["p", 100, "Essa é a carta do INSS. Será que tenho direito?"],
          ["a", 95, "Juliana passou para Análise Jurídica: “Ver a carta do INSS”"],
        ]),
        passagem: { deSetorId: "comercial", dePessoaId: "gestora", paraSetorId: "analise", paraPessoaId: null, recado: "Ver a carta do INSS", em: agora - 95 * MIN },
      }),
      base({
        id: "c-2", nome: "Davi Prado", teseId: "veiculo", respostas: { vei1: "Uns 3 anos", vei2: "Chegou multa" }, naoLidas: 1, roboParado: "a pessoa mandou áudio", origem: "TikTok",
        mensagens: falas("Juliana", [
          ["p", 80, "Vendi uma moto e chegou multa no meu nome"], ["e", 76, "Faz quanto tempo que você vendeu?"],
          ["p", 70, "Uns 3 anos"], ["e", 68, "Entendi. Você tem algum comprovante da venda?"], ["p", 35, "Áudio de 40 segundos", "audio", "Tenho sim, tenho o recibo. Vendi para um conhecido, ele falou que ia passar para o nome dele e não passou. Agora chegou multa aqui em casa e eu não sei o que fazer."],
        ]),
      }),
      base({
        id: "c-3", nome: "Lúcia Teles", teseId: "ipva", respostas: { ipva1: "Para o meu filho", ipva2: "Tenho" }, naoLidas: 1, etiquetaIds: ["indicacao"], origem: "Indicação",
        rascunho: { texto: "Entendi. O veículo está registrado em qual estado?", perguntaId: "ipva3" },
        mensagens: falas("Juliana", [
          ["p", 22, "Boa noite, queria saber da isenção de IPVA"], ["e", 20, "A isenção seria para você ou para alguém da família?"],
          ["p", 17, "Para o meu filho"], ["e", 15, "Entendi. Já tem o laudo?"], ["p", 4, "Tenho"],
        ]),
      }),
      base({
        id: "c-4", nome: "Paulo Nunes", teseId: "aplicativo", respostas: { app1: "Conta duplicada", app2: "Fiz, negaram", app3: "3 anos" }, etapaId: "proposta", etiquetaIds: ["followup"], temperatura: "quente",
        proposta: { valor: 1000, forma: "em 2 vezes", situacao: "enviada", em: agora - 26 * H },
        proximo: { texto: "Perguntar o que ele decidiu", em: agora - 20 * MIN, automatico: false },
        mensagens: falas("Juliana", [["p", 27 * 60, "Rodava fazia 3 anos"], ["e", 26 * 60, "Entendi. Te mandei a proposta. Qualquer dúvida, me chama por aqui."]]),
        notas: [{ id: "n-1", texto: "Prefere falar depois das 14h.", autor: "Juliana", em: agora - 26 * H }],
      }),
      base({
        id: "c-5", nome: "Marta Reis", teseId: "acidente", respostas: { aci1: "De moto, em 2023" }, responsavelId: "tania", etiquetaIds: ["documentos"],
        proximo: { texto: "Cobrar os exames", em: diaAs(agora, 2, 9), automatico: false },
        mensagens: falas("Tânia (inventada)", [["p", 30 * 60, "Vou procurar os exames e te mando"], ["e", 29 * 60, "Combinado, fico no aguardo."]]),
      }),
      base({
        id: "c-6", nome: "Marcos Vidal", setorId: "cliente", responsavelId: "tania", etapaId: "fechado", naoLidas: 1, roboParado: "já é cliente", origem: "Indicação",
        ficha: { clienteDesde: "março de 2026", processo: "Benefício no INSS (caso inventado)", andamento: "Perícia marcada", proximaData: "Perícia em 21/01, às 9h", falta: "Laudo atualizado", contrato: { valor: null, forma: "", assinado: true }, caso: "Benefício no INSS" }, criadaEm: agora - 270 * 24 * H,
        mensagens: falas("Tânia (inventada)", [["e", 3 * 24 * 60, "Bom dia! Sua perícia foi marcada."], ["p", 50, "Bom dia, preciso levar algum documento na perícia?"]]),
        notas: [{ id: "n-2", texto: "Prefere receber áudio.", autor: "Tânia (inventada)", em: agora - 72 * H }],
      }),
      base({
        id: "c-7", nome: "Sônia Barreto", setorId: "financeiro", responsavelId: "caio", etapaId: "fechado", roboParado: "já é cliente",
        proximo: { texto: "Confirmar se a parcela entrou", em: diaAs(agora, 1, 10), automatico: false },
        ficha: { clienteDesde: "outubro de 2026", processo: "Ação do consumidor (caso inventado)", andamento: "Aguardando a resposta do banco", proximaData: null, falta: null, contrato: { valor: 900, forma: "em 3 parcelas", assinado: true }, caso: "Ação do consumidor" }, criadaEm: agora - 70 * 24 * H,
        mensagens: falas("Caio (inventado)", [["p", 6 * 60, "Vou pagar a parcela amanhã"], ["e", 5 * 60, "Combinado, obrigado por avisar."]]),
      }),
      base({
        id: "c-8", nome: "Otávio Pires", perda: "Achou o valor alto", etapaId: "nao", teseId: "veiculo", encerrada: { motivo: "Achou o valor alto", em: agora - 48 * H },
        mensagens: falas("Juliana", [["p", 50 * 60, "Vou deixar para depois, obrigado"], ["a", 48 * 60, "Juliana encerrou: Achou o valor alto"]]),
      }),
      base({
        id: "c-9", nome: "Joana Freitas", teseId: "acidente", respostas: { aci1: "No trabalho, em 2022", aci2: "Perdi força na mão", aci3: "Sim" }, etapaId: "proposta", temperatura: "morno", origem: "Site",
        proposta: { valor: 1200, forma: "entrada e 3 parcelas", situacao: "enviada", em: agora - 96 * H },
        proximo: { texto: "Perguntar o que ela decidiu", em: diaAs(agora, 1, 14), automatico: false },
        mensagens: falas("Juliana", [["p", 98 * 60, "Tenho os exames todos"], ["e", 97 * 60, "Ótimo. Te mandei a proposta por aqui."]]),
      }),
      base({
        id: "c-10", nome: "Edson Paiva", teseId: "ipva", respostas: { ipva1: "Para mim" }, origem: "TikTok",
        programadas: [
          { id: "pr-1", texto: "Oi! Conseguiu ver a minha mensagem? Se preferir, pode responder por áudio.", em: diaAs(agora, 1, 9), autor: "Juliana", parada: false },
          { id: "pr-2", texto: "Passando para saber se você quer seguir com o atendimento. Fico à disposição por aqui.", em: diaAs(agora, 3, 9), autor: "Juliana", parada: false },
        ],
        mensagens: falas("Juliana", [["p", 8 * 60, "É para mim mesmo"], ["e", 7 * 60, "Entendi. Já tem o laudo?"]]),
      }),
    ],
    historico: historicoFicticio(agora),
  };
}

/** Leads inventados que o botão "Chegou lead novo" coloca na central, um por vez. */
export const LEADS_DE_TESTE = [
  { nome: "Bruna Sales", texto: "Oi, estou grávida de 7 meses e queria saber do salário-maternidade", origem: "Instagram" },
  { nome: "Wagner Luz", texto: "Bloquearam a minha conta do aplicativo sem explicar nada", origem: "TikTok" },
  { nome: "Célia Fontes", texto: "Olá, posso ter mais informações?", origem: "Instagram" },
  { nome: "Igor Matos", texto: "Boa noite, eu sofri um acidente e queria entender o que dá para fazer.", origem: "Site", audio: true },
  { nome: "Neide Amaral", texto: "Quanto custa para entrar com o processo?", origem: "Indicação" },
];
