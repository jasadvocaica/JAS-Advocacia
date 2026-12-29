import { supabase } from "@/integrations/supabase/client";
import type { LigacaoAgente } from "./ligacao";

async function chamar<T>(acao: string, corpo: object = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke("agente-atendimento", { body: { acao, ...corpo } });
  if (error) {
    const r = (error as { context?: Response }).context;
    const j = r && typeof r.json === "function" ? await r.json().catch(() => null) : null;
    throw new Error(j?.error ?? "Não consegui falar com o servidor da agente.");
  }
  return data as T;
}

/** Ligação de verdade. A chave da OpenAI fica só no servidor e nunca passa por aqui. */
export const ligacaoSupabase: LigacaoAgente = {
  situacao: () => chamar("situacao"),
  ler: async () => (await chamar<{ config: Awaited<ReturnType<LigacaoAgente["ler"]>> }>("ler")).config,
  guardar: async (config) => { await chamar("guardar", { config }); },
  entender: async (p) => (await chamar<{ leitura: Awaited<ReturnType<LigacaoAgente["entender"]>> }>("ensaiar", p)).leitura,
};
