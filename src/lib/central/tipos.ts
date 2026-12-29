/** Tipos da central de atendimento. Nada aqui depende do banco: o armazenamento é trocável. */

export interface Pessoa { id: string; nome: string; gestora: boolean; setorIds: string[] }
export interface Setor { id: string; nome: string; prazoMin: number }
export interface Etapa { id: string; nome: string }
export interface Etiqueta { id: string; nome: string }
export interface Pergunta { id: string; texto: string }
export interface Tese { id: string; nome: string; palavras: string; perguntas: Pergunta[] }
export interface RespostaPronta { id: string; titulo: string; texto: string }

export interface ConfigRobo {
  rascunhos: boolean;
  boasVindas: boolean;
  textoBoasVindas: string;
  pararNoAudio: boolean;
  /** Palavras separadas por vírgula que passam a conversa para uma pessoa. */
  palavrasParaPessoa: string;
  textoFim: string;
}

export interface Mensagem {
  id: string;
  de: "pessoa" | "escritorio" | "aviso";
  tipo: "texto" | "audio";
  texto: string;
  em: number;
  autor?: string;
}
export interface Nota { id: string; texto: string; autor: string; em: number }
export interface ProximoContato { texto: string; em: number; automatico: boolean }
export interface Passagem {
  deSetorId: string;
  dePessoaId: string | null;
  paraSetorId: string;
  paraPessoaId: string | null;
  recado: string;
  em: number;
}
export interface Rascunho { texto: string; perguntaId: string | null }
export interface Ficha {
  clienteDesde: string;
  processo: string | null;
  andamento: string | null;
  proximaData: string | null;
  falta: string | null;
}

export interface Conversa {
  id: string;
  nome: string;
  telefone: string;
  origem: string;
  setorId: string;
  responsavelId: string | null;
  passagem: Passagem | null;
  teseId: string | null;
  respostas: Record<string, string>;
  perguntaFeitaId: string | null;
  etapaId: string;
  etiquetaIds: string[];
  proximo: ProximoContato | null;
  encerrada: { motivo: string; em: number } | null;
  mensagens: Mensagem[];
  notas: Nota[];
  naoLidas: number;
  rascunho: Rascunho | null;
  /** Motivo pelo qual o robô parou nesta conversa, em palavras simples. */
  roboParado: string | null;
  /** Só existe quando a pessoa já é cliente do escritório. */
  ficha: Ficha | null;
}

export interface EstadoCentral {
  versao: number;
  /** Só no teste: quanto o relógio foi adiantado, em milissegundos. */
  adiantadoMs: number;
  contador: number;
  euId: string;
  diasParaRetomar: number;
  pessoas: Pessoa[];
  setores: Setor[];
  etapas: Etapa[];
  etiquetas: Etiqueta[];
  teses: Tese[];
  prontas: RespostaPronta[];
  robo: ConfigRobo;
  conversas: Conversa[];
}

export type Situacao = "sem_retorno" | "responder" | "chamar" | "sem_proximo" | "esperando" | "encerrada";
