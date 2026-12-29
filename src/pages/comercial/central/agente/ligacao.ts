import type { Agente, Atendimento, ConfigAgentes, Leitura, Roteiro, TeseAgente } from "@/lib/central/agente";

export interface SituacaoLigacoes { banco: boolean; openai: boolean; whatsapp: boolean; zapsign: boolean; gastoMes: number }
export interface PedidoLeitura { agente: Agente; teses: TeseAgente[]; roteiros: Record<string, Roteiro>; atendimento: Atendimento; texto: string }
/**
 * Contrato entre a tela e o servidor. No modo de teste ninguém passa uma ligação,
 * e a tela funciona inteira com regras simples, sem internet.
 */
export interface LigacaoAgente {
  situacao(): Promise<SituacaoLigacoes>;
  ler(): Promise<ConfigAgentes | null>;
  guardar(c: ConfigAgentes): Promise<void>;
  entender(p: PedidoLeitura): Promise<Leitura>;
}
