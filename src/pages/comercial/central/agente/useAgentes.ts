import { useCallback, useEffect, useState } from "react";
import { configPadrao, validarConfig, VERSAO_AGENTES, type ConfigAgentes } from "@/lib/central/agente";
import type { LigacaoAgente, SituacaoLigacoes } from "./ligacao";

const CHAVE = "central-agentes-teste";
export type PrepararAgentes = (c: ConfigAgentes) => ConfigAgentes;

function guardada(): ConfigAgentes | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    return c?.versao === VERSAO_AGENTES ? validarConfig(c) : null;
  } catch { return null; }
}

/** A configuração fica neste navegador e, quando houver ligação com o servidor, também pode ser guardada lá. */
export function useAgentes(setorId: string, preparar: PrepararAgentes = (c) => c, ligacao?: LigacaoAgente) {
  const [config, setConfig] = useState<ConfigAgentes>(() => guardada() ?? preparar(configPadrao(setorId)));
  const [situacao, setSituacao] = useState<SituacaoLigacoes | null>(null);
  useEffect(() => { try { localStorage.setItem(CHAVE, JSON.stringify(config)); } catch { /* segue só na memória */ } }, [config]);
  const conferir = useCallback(async () => {
    if (!ligacao) return null;
    try { const s = await ligacao.situacao(); setSituacao(s); return s; } catch { setSituacao(null); return null; }
  }, [ligacao]);
  useEffect(() => { void conferir(); }, [conferir]);
  const recomecar = useCallback(() => setConfig(preparar(configPadrao(setorId))), [preparar, setorId]);
  return { config, setConfig, situacao, conferir, recomecar };
}
