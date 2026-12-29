/** Tipos da central de atendimento. Nada aqui depende do banco: o armazenamento é trocável. */

export interface Pessoa { id: string; nome: string; gestora: boolean; setorIds: string[]; /** Falso: acompanha, mas não escreve para ninguém. */ responde: boolean }
export interface Setor { id: string; nome: string; prazoMin: number }
/** O papel liga a etapa às propostas. O nome continua livre. */
export type PapelEtapa = "proposta" | "fechado" | "nao";
export interface Etapa { id: string; nome: string; papel?: PapelEtapa }
export interface Motivo { id: string; nome: string }
export interface Arquivo { id: string; nome: string }
export interface Etiqueta { id: string; nome: string }
export interface Pergunta {
  id: string;
  texto: string;
  /** Só pergunta quando a resposta de outra pergunta tem esta palavra. */
  se?: { perguntaId: string; palavra: string };
}
export interface Documento { id: string; texto: string }
export interface Retorno { id: string; dias: number; texto: string }
export interface Tese { id: string; nome: string; palavras: string; robo: boolean; perguntas: Pergunta[]; documentos: Documento[]; retornos: Retorno[] }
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
  tipo: "texto" | "audio" | "foto" | "documento";
  texto: string;
  /** Áudio escrito. No teste, a transcrição é inventada. */
  transcricao?: string;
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
export interface Programada { id: string; texto: string; em: number; autor: string; /** A pessoa respondeu antes: não sai sozinha. */ parada: boolean }
export interface Proposta { valor: number; forma: string; situacao: "enviada" | "aceita" | "recusada"; em: number }
export type Temperatura = "quente" | "morno" | "frio";
export interface Rascunho { texto: string; perguntaId: string | null }
export interface Ficha {
  clienteDesde: string;
  processo: string | null;
  andamento: string | null;
  proximaData: string | null;
  falta: string | null;
  contrato: { valor: number | null; forma: string; assinado: boolean } | null;
  caso: string | null;
}

export interface Conversa {
  id: string;
  nome: string;
  telefone: string;
  origem: string;
  criadaEm: number;
  setorId: string;
  responsavelId: string | null;
  passagem: Passagem | null;
  teseId: string | null;
  respostas: Record<string, string>;
  perguntaFeitaId: string | null;
  etapaId: string;
  etiquetaIds: string[];
  proximo: ProximoContato | null;
  programadas: Programada[];
  proposta: Proposta | null;
  temperatura: Temperatura | null;
  /** Documentos da tese que já chegaram. */
  documentosOk: string[];
  perda: string | null;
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

/** Lead antigo, só para os resultados. */
export interface LeadAntigo {
  em: number; teseId: string; origem: string; proposta: boolean; fechado: boolean; valor: number; perda: string | null; minutosResposta: number;
}

export interface EstadoCentral {
  versao: number;
  /** Só no teste: quanto o relógio foi adiantado, em milissegundos. */
  adiantadoMs: number;
  contador: number;
  euId: string;
  diasParaRetomar: number;
  diasPropostaParada: number;
  /** Mensagem programada só sai entre estas horas. */
  horario: { das: number; ate: number };
  pessoas: Pessoa[];
  setores: Setor[];
  etapas: Etapa[];
  etiquetas: Etiqueta[];
  teses: Tese[];
  prontas: RespostaPronta[];
  motivos: Motivo[];
  arquivos: Arquivo[];
  robo: ConfigRobo;
  conversas: Conversa[];
  historico: LeadAntigo[];
}

export type Situacao = "sem_retorno" | "responder" | "chamar" | "sem_proximo" | "esperando" | "encerrada";
