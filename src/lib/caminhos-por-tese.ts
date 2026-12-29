import type { TeseId } from "@/lib/teses";

/**
 * Sugestões de caminho por tese. Nada aqui vira tarefa sozinho: a gestora abre no editor,
 * muda o que quiser e salva. Só então o caminho aparece para a equipe usar.
 */
export interface EtapaCaminho {
  titulo: string;
  descricao?: string;
  dias: number;
  corridos?: boolean;
  responsavel?: "advogado_caso" | "gestor" | "estagiario";
  itens?: string[];
}
export interface Caminho { id: string; tese: TeseId; nome: string; descricao: string; area: "previdenciario" | "trabalhista" | "civil"; etapas: EtapaCaminho[] }

const SEM_SENHA = "Nunca peça a senha do gov.br. A própria pessoa entra, ou o escritório usa a procuração.";
const BASICOS = ["Documento com foto e CPF", "Comprovante de endereço", "Procuração assinada", "Contrato assinado"];

const acompanhar: EtapaCaminho[] = [
  { titulo: "Fazer o pedido no INSS", descricao: SEM_SENHA, dias: 5, itens: ["Anotar o número e a data do pedido no processo", "Guardar o comprovante"] },
  { titulo: "Ver como está o pedido", descricao: "Se houver exigência ou perícia, anote em Pedidos no INSS.", dias: 30, corridos: true, responsavel: "estagiario" },
];
const decidir: EtapaCaminho = { titulo: "Decidir o próximo passo com a resposta do INSS", descricao: "Concedido: conferir valor e data. Negado: anotar em Pedidos no INSS para abrir o prazo.", dias: 60, corridos: true, responsavel: "gestor" };

export const CAMINHOS: Caminho[] = [
  {
    id: "maternidade", tese: "maternidade", nome: "Salário-maternidade", area: "previdenciario",
    descricao: "Do contrato assinado à resposta do INSS.",
    etapas: [
      { titulo: "Conferir os documentos", dias: 1, responsavel: "estagiario", itens: [...BASICOS, "Certidão de nascimento da criança", "Carteira de trabalho", "Se for trabalho rural, provas da atividade"] },
      { titulo: "Conferir o CNIS e o direito", descricao: "Ver contribuições e se a pessoa ainda tinha direito na data do parto.", dias: 3 },
      ...acompanhar, decidir,
    ],
  },
  {
    id: "acidente", tese: "acidente", nome: "Auxílio-acidente", area: "previdenciario",
    descricao: "Sequela que reduziu a capacidade para o trabalho.",
    etapas: [
      { titulo: "Conferir os documentos", dias: 1, responsavel: "estagiario", itens: [...BASICOS, "Laudos, exames e receitas", "Boletim de ocorrência ou CAT, se houver", "Carteira de trabalho"] },
      { titulo: "Conferir o CNIS e benefícios anteriores", descricao: "Ver se já houve benefício por incapacidade e quando terminou.", dias: 3 },
      { titulo: "Pedir laudo que descreva a sequela", descricao: "O laudo precisa dizer o que a pessoa não consegue mais fazer no trabalho dela.", dias: 7 },
      ...acompanhar,
      { titulo: "Preparar o cliente para a perícia", dias: 20, corridos: true, itens: ["Marcar em Audiências e perícias", "Separar laudos por data", "Mandar o lembrete"] },
      decidir,
    ],
  },
  {
    id: "incapacidade", tese: "incapacidade", nome: "Benefício por incapacidade", area: "previdenciario",
    descricao: "Afastamento por doença ou acidente.",
    etapas: [
      { titulo: "Conferir os documentos", dias: 1, responsavel: "estagiario", itens: [...BASICOS, "Atestado recente com CID e tempo de afastamento", "Exames e receitas", "Carteira de trabalho"] },
      { titulo: "Conferir o CNIS e o direito", dias: 2 },
      ...acompanhar,
      { titulo: "Preparar o cliente para a perícia", dias: 15, corridos: true, itens: ["Marcar em Audiências e perícias", "Separar laudos por data", "Mandar o lembrete"] },
      decidir,
    ],
  },
  {
    id: "bpc", tese: "bpc", nome: "BPC/LOAS", area: "previdenciario",
    descricao: "Pessoa idosa ou com deficiência, com baixa renda.",
    etapas: [
      { titulo: "Conferir os documentos", dias: 1, responsavel: "estagiario", itens: [...BASICOS, "Documentos de todos da casa", "Comprovantes de renda da casa", "Laudos, se for por deficiência"] },
      { titulo: "Conferir o CadÚnico", descricao: "O cadastro precisa estar atualizado. Se não estiver, a pessoa vai ao CRAS.", dias: 3, responsavel: "estagiario" },
      { titulo: "Conferir a renda da casa", dias: 3 },
      ...acompanhar,
      { titulo: "Preparar para a avaliação social e a perícia", dias: 20, corridos: true, itens: ["Marcar em Audiências e perícias", "Mandar o lembrete"] },
      decidir,
    ],
  },
];
export const caminhoPorId = (id?: string | null) => CAMINHOS.find((c) => c.id === id) ?? null;

// ---------- modelos de petição que valem a pena ter ----------
export interface EsqueletoModelo {
  id: string; tese: TeseId; titulo: string; categoria: "administrativo_inss" | "peticao_inicial" | "recurso"; partes: string[];
}
const ADM = ["Do pedido", "Dos fatos", "Dos documentos que acompanham", "Do que se pede"];
const INICIAL = ["Dos fatos", "Do pedido feito no INSS e da negativa", "Do direito", "Das provas", "Dos pedidos", "Do valor da causa"];
export const ESQUELETOS: EsqueletoModelo[] = [
  { id: "maternidade-adm", tese: "maternidade", titulo: "Requerimento ao INSS, salário-maternidade", categoria: "administrativo_inss", partes: ADM },
  { id: "maternidade-inicial", tese: "maternidade", titulo: "Petição inicial, salário-maternidade", categoria: "peticao_inicial", partes: INICIAL },
  { id: "acidente-inicial", tese: "acidente", titulo: "Petição inicial, auxílio-acidente", categoria: "peticao_inicial", partes: INICIAL },
  { id: "incapacidade-inicial", tese: "incapacidade", titulo: "Petição inicial, benefício por incapacidade", categoria: "peticao_inicial", partes: INICIAL },
  { id: "bpc-inicial", tese: "bpc", titulo: "Petição inicial, BPC/LOAS", categoria: "peticao_inicial", partes: ["Dos fatos", "Da composição e da renda da casa", "Do pedido feito no INSS e da negativa", "Do direito", "Das provas", "Dos pedidos", "Do valor da causa"] },
  { id: "recurso-crps", tese: "outra", titulo: "Recurso administrativo contra a negativa do INSS", categoria: "recurso", partes: ["Da decisão", "Por que ela deve mudar", "Dos documentos que acompanham", "Do que se pede"] },
];
export const esqueletoPorId = (id?: string | null) => ESQUELETOS.find((e) => e.id === id) ?? null;

/** Só a estrutura, com os dados do cliente em campos automáticos. O texto jurídico é o da advogada. */
export function htmlDoEsqueleto(e: EsqueletoModelo): string {
  const destino = e.categoria === "peticao_inicial"
    ? "AO JUÍZO DA {{vara}} DE {{comarca_processo}}"
    : e.categoria === "recurso" ? "À JUNTA DE RECURSOS DO CONSELHO DE RECURSOS DA PREVIDÊNCIA SOCIAL" : "AO INSTITUTO NACIONAL DO SEGURO SOCIAL";
  const benef = e.categoria === "peticao_inicial" ? "" : "<p>Benefício nº {{nb}}, pedido em {{der}}.</p>";
  return [
    `<p style="text-align: center"><strong>${destino}</strong></p>`,
    "<p></p>", benef,
    "<p>{{qualificacao_completa}}, por sua advogada, vem apresentar:</p>",
    `<p style="text-align: center"><strong>${e.titulo.toUpperCase()}</strong></p>`,
    ...e.partes.map((p) => `<h2>${p}</h2><p>[escreva aqui o texto que você usa]</p>`),
    "<p>{{cidade_cliente}}, {{data_extenso}}.</p>",
    "<p><strong>{{nome_advogado}}</strong><br>{{oab}}</p>",
  ].join("");
}
/** Um modelo com o texto por escrever não pode virar petição. */
export const temTextoPorEscrever = (html: string) => html.includes("[escreva aqui o texto que você usa]");
