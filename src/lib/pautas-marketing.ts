import { useEffect, useState } from "react";

/**
 * As tarefas de marketing (aprovar pauta, produzir, publicar) entram na Controladoria
 * com o título começando por "Marketing ·". Elas não são prazos jurídicos, então
 * ficam escondidas por padrão na fila e na agenda, com um botão para mostrar.
 */
export function ehPautaMarketing(titulo: string | null | undefined): boolean {
  return /^\s*(\[[^\]]*\]\s*)?marketing\s*[·:-]/i.test(titulo ?? "");
}

const CHAVE = "jas:mostrar-pautas-marketing";

/** Lembra, no navegador, se a pessoa quer ver as pautas de marketing junto com o resto. */
export function useMostrarMarketing(): [boolean, (v: boolean) => void] {
  const [mostrar, setMostrar] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CHAVE) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, mostrar ? "1" : "0");
    } catch {
      /* navegador sem armazenamento: só não lembra a escolha */
    }
  }, [mostrar]);
  return [mostrar, setMostrar];
}
