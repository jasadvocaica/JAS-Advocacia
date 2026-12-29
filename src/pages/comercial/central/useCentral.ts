import { useCallback, useEffect, useMemo, useState } from "react";
import { aplicar, type Acao } from "@/lib/central/central";
import { estadoFicticio, VERSAO_CENTRAL } from "@/lib/central/dados-ficticios";
import { migrar } from "@/lib/central/migrar";
import type { EstadoCentral } from "@/lib/central/tipos";

/**
 * Guarda a central SÓ neste navegador. Não há Supabase nem WhatsApp aqui de propósito:
 * é o modo de teste, com dados inventados. Na versão real, só este arquivo muda.
 */
const CHAVE = "central-atendimento-teste";

function ler(novo: () => EstadoCentral): EstadoCentral | null {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as EstadoCentral | null;
    return e && e.versao <= VERSAO_CENTRAL && Array.isArray(e.conversas) && e.setores.length > 0 ? migrar(e, novo()) : null;
  } catch { return null; }
}

export function useCentral(preparar: (e: EstadoCentral) => EstadoCentral = (e) => e) {
  const novo = useCallback(() => preparar(estadoFicticio(Date.now())), [preparar]);
  const [estado, setEstado] = useState<EstadoCentral>(() => ler(novo) ?? novo());
  const [relogio, setRelogio] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => {
      setRelogio(Date.now());
      setEstado((e) => aplicar(e, { tipo: "relogio" }, Date.now() + e.adiantadoMs));
    }, 20_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem espaço ou bloqueado: segue só na memória */ }
  }, [estado]);

  const agir = useCallback((a: Acao) => {
    setRelogio(Date.now());
    setEstado((e) => {
      const n = aplicar(e, a, Date.now() + e.adiantadoMs);
      // O relógio pode ter andado: solta as programadas que deram a hora.
      return a.tipo === "adiantar" ? aplicar(n, { tipo: "relogio" }, Date.now() + n.adiantadoMs) : n;
    });
  }, []);
  const recomecar = useCallback(() => setEstado(novo()), [novo]);
  const agora = relogio + estado.adiantadoMs;
  return useMemo(() => ({ estado, agora, agir, recomecar }), [estado, agora, agir, recomecar]);
}
export type Agir = (a: Acao) => void;
