import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Tipos de uma configuração armazenada em `configuracoes_sistema`.
 */
export type ConfigTipo = "texto" | "numero" | "booleano" | "json" | "cor" | "arquivo";

export interface ConfiguracaoItem {
  chave: string;
  valor: string | null;
  valor_json: unknown;
  tipo: ConfigTipo;
  descricao: string | null;
  editavel_por: "gestor" | "sistema";
  publica: boolean;
}

/** Mapa { chave: valor já tipado } pronto para consumo. */
export type ConfigMap = Record<string, string | number | boolean | unknown>;

function tipar(item: ConfiguracaoItem): string | number | boolean | unknown {
  if (item.tipo === "json") return item.valor_json ?? null;
  if (item.valor === null || item.valor === undefined) return "";
  switch (item.tipo) {
    case "numero":
      return Number(item.valor);
    case "booleano":
      return item.valor === "true";
    default:
      return item.valor;
  }
}

/**
 * Hook para ler/gravar configurações de uma seção do sistema.
 *
 * Camadas de proteção:
 *  1. Rota `/configuracoes/*` protegida por `requireGestor` (front).
 *  2. RLS no banco: apenas `is_gestor(auth.uid())` pode escrever, e leitura
 *     ampla também só é liberada para gestores (públicas para autenticados).
 *  3. Este hook trava read/write no cliente: se o usuário não for gestor,
 *     nem dispara as queries — evita chamadas acidentais e mensagens de erro
 *     do RLS em telas que reutilizem o hook fora do módulo Configurações.
 */
export function useConfiguracoes(secao: string) {
  const { isGestor, loading: authLoading, user } = useAuth();
  const [config, setConfig] = useState<ConfigMap>({});
  const [meta, setMeta] = useState<Record<string, ConfiguracaoItem>>({});
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    // Só carrega quando temos certeza do estado de auth e o usuário é gestor.
    if (authLoading) return;
    if (!user || !isGestor) {
      setConfig({});
      setMeta({});
      setErro("Acesso restrito a gestores");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErro(null);
    const { data, error } = await supabase
      .from("configuracoes_sistema")
      .select("chave, valor, valor_json, tipo, descricao, editavel_por, publica")
      .eq("secao", secao)
      .order("chave");

    if (error) {
      setErro(error.message);
      setLoading(false);
      return;
    }

    const valores: ConfigMap = {};
    const metaMap: Record<string, ConfiguracaoItem> = {};
    (data ?? []).forEach((item) => {
      const it = item as ConfiguracaoItem;
      valores[it.chave] = tipar(it);
      metaMap[it.chave] = it;
    });
    setConfig(valores);
    setMeta(metaMap);
    setLoading(false);
  }, [secao, authLoading, user, isGestor]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  /**
   * Grava uma chave no banco, sem recarregar a seção.
   * Devolve null quando deu certo, ou a mensagem de erro.
   */
  const gravarChave = useCallback(
    async (chave: string, valor: unknown, userId: string | null): Promise<string | null> => {
      const item = meta[chave];
      if (!item) return `Configuração ${secao}.${chave} não encontrada`;
      if (item.editavel_por === "sistema") return "Esta configuração não pode ser editada";

      const update: Record<string, unknown> = {};
      if (userId) update.atualizado_por = userId;
      if (item.tipo === "json") {
        update.valor_json = valor as never;
        update.valor = null;
      } else {
        update.valor = valor === null || valor === undefined ? null : String(valor);
        update.valor_json = null;
      }

      const { error } = await supabase
        .from("configuracoes_sistema")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update(update as any)
        .eq("secao", secao)
        .eq("chave", chave);
      return error ? error.message : null;
    },
    [meta, secao],
  );

  /** Atualiza uma única chave. */
  const salvarChave = useCallback(
    async (chave: string, valor: unknown) => {
      // Defesa em profundidade: bloqueia salvamento client-side se não for gestor.
      if (!isGestor) {
        toast.error("Apenas gestores podem alterar configurações do sistema");
        return false;
      }

      setSalvando(true);
      const { data: auth } = await supabase.auth.getUser();
      const erroMsg = await gravarChave(chave, valor, auth.user?.id ?? null);
      setSalvando(false);
      if (erroMsg) {
        toast.error(`Erro ao salvar: ${erroMsg}`);
        return false;
      }
      await carregar();
      return true;
    },
    [gravarChave, carregar, isGestor],
  );

  /**
   * Atualiza várias chaves de uma vez. Grava só o que mudou, todas juntas,
   * e recarrega a seção uma única vez no fim (antes recarregava a cada chave,
   * o que deixava o botão em "Salvando…" por muito tempo e podia perder
   * as últimas chaves se a pessoa saísse da tela).
   */
  const salvar = useCallback(
    async (updates: Record<string, unknown>) => {
      if (!isGestor) {
        toast.error("Apenas gestores podem alterar configurações do sistema");
        return false;
      }

      const alteradas = Object.entries(updates).filter(([chave, valor]) => {
        const item = meta[chave];
        // Chave desconhecida segue adiante para avisar o erro, como antes.
        if (!item || item.tipo === "json") return true;
        return String(config[chave] ?? "") !== String(valor ?? "");
      });
      if (alteradas.length === 0) {
        toast.success("Nada para salvar: tudo já está atualizado");
        return true;
      }

      setSalvando(true);
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id ?? null;
      const erros = (
        await Promise.all(alteradas.map(([chave, valor]) => gravarChave(chave, valor, userId)))
      ).filter((e): e is string => e !== null);
      setSalvando(false);
      await carregar();

      const okCount = alteradas.length - erros.length;
      if (erros.length === 0) toast.success(`${okCount} configurações salvas`);
      else toast.warning(`${okCount} salvas, ${erros.length} com erro: ${erros[0]}`);
      return erros.length === 0;
    },
    [gravarChave, carregar, isGestor, meta, config],
  );

  return {
    config,
    meta,
    loading: loading || authLoading,
    salvando,
    erro,
    isGestor,
    salvar,
    salvarChave,
    recarregar: carregar,
  };
}
