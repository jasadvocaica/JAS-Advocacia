import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const EVENTO_MENSAGENS_PORTAL = "mensagens-portal-mudou";

/** Quantas mensagens de clientes, vindas do portal, ninguém abriu ainda. */
export function useMensagensPortalNaoLidas(ativo: boolean): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const contar = async () => {
      const { count, error } = await supabase.from("cliente_portal_mensagens")
        .select("id", { count: "exact", head: true }).eq("remetente_tipo", "cliente").eq("lida", false);
      if (vivo && !error) setN(count ?? 0);
    };
    void contar();
    const t = setInterval(() => { if (!document.hidden) void contar(); }, 120_000);
    window.addEventListener("focus", contar);
    window.addEventListener(EVENTO_MENSAGENS_PORTAL, contar);
    return () => {
      vivo = false; clearInterval(t);
      window.removeEventListener("focus", contar);
      window.removeEventListener(EVENTO_MENSAGENS_PORTAL, contar);
    };
  }, [ativo]);
  return ativo ? n : 0;
}
