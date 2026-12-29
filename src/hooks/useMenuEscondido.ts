import { useCallback, useEffect, useState } from "react";

/** Saem da frente de início. Continuam funcionando, e voltam em "Arrumar o menu". */
export const ESCONDIDOS_DE_INICIO = ["/escritorio", "/marketing"];
const EVENTO = "menu-escondido-mudou";
const chave = (userId?: string) => `menu:escondido:${userId ?? "sem-login"}`;

function ler(userId?: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(chave(userId)) ?? "null");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : ESCONDIDOS_DE_INICIO;
  } catch {
    return ESCONDIDOS_DE_INICIO;
  }
}

/** O que cada pessoa tirou do próprio menu, neste aparelho. Não muda permissão nem apaga tela. */
export function useMenuEscondido(userId?: string) {
  const [escondidos, setEscondidos] = useState<string[]>(() => ler(userId));
  useEffect(() => {
    const atualizar = () => setEscondidos(ler(userId));
    atualizar();
    window.addEventListener(EVENTO, atualizar);
    return () => window.removeEventListener(EVENTO, atualizar);
  }, [userId]);
  const salvar = useCallback((lista: string[]) => {
    try { localStorage.setItem(chave(userId), JSON.stringify(lista)); } catch { /* sem espaço: vale só até fechar */ }
    window.dispatchEvent(new Event(EVENTO));
  }, [userId]);
  return { escondidos, salvar };
}
