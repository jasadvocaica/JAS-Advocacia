import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileSignature, Plus } from "lucide-react";
import { formatCNJ, formatDate } from "@/lib/format";
import { CATEGORIAS_LABEL, DocCategoria, DocPecaStatus, STATUS_COR, STATUS_LABEL } from "./types";

interface PecaResumo {
  id: string;
  titulo: string;
  categoria: DocCategoria;
  status: DocPecaStatus;
  atualizado_em: string;
  processo?: { numero_cnj: string | null } | null;
}

/**
 * Peças (petições, contratos, procurações…) de um cliente ou de um processo,
 * com o atalho para começar uma nova já com o cliente e o processo preenchidos.
 */
export function PecasVinculadas({ clienteId, processoId }: { clienteId: string; processoId?: string }) {
  const { hasPermission } = useAuth();
  const podeCriar = hasPermission("documentos", "criar");
  const [pecas, setPecas] = useState<PecaResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      let q = supabase
        .from("doc_pecas")
        .select("id, titulo, categoria, status, atualizado_em, processo:processos(numero_cnj)")
        .order("atualizado_em", { ascending: false })
        .limit(100);
      q = processoId ? q.eq("processo_id", processoId) : q.eq("cliente_id", clienteId);
      const { data, error } = await q;
      if (!ativo) return;
      if (error) setErro(error.message);
      else setPecas((data ?? []) as unknown as PecaResumo[]);
      setCarregando(false);
    })();
    return () => {
      ativo = false;
    };
  }, [clienteId, processoId]);

  const novaUrl = `/documentos/pecas/novo?cliente_id=${clienteId}${processoId ? `&processo_id=${processoId}` : ""}`;

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-primary" /> Peças e petições
          </h3>
          <p className="text-xs text-muted-foreground">
            {processoId ? "Feitas para este processo" : "Feitas para este cliente"}
          </p>
        </div>
        {podeCriar && (
          <Button asChild size="sm">
            <Link to={novaUrl}>
              <Plus className="w-4 h-4" /> Nova peça
            </Link>
          </Button>
        )}
      </div>

      {carregando ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : erro ? (
        <p className="text-sm text-destructive">Não foi possível carregar as peças: {erro}</p>
      ) : pecas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma peça ainda. Use “Nova peça” para começar a partir de um modelo.</p>
      ) : (
        <ul className="divide-y divide-border">
          {pecas.map((p) => (
            <li key={p.id}>
              <Link
                to={`/documentos/pecas/${p.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-muted/40 rounded-md px-2 -mx-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{p.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {CATEGORIAS_LABEL[p.categoria] ?? p.categoria}
                    {!processoId && p.processo?.numero_cnj ? ` · ${formatCNJ(p.processo.numero_cnj)}` : ""}
                    {` · ${formatDate(p.atualizado_em)}`}
                  </p>
                </div>
                <Badge variant="outline" className={STATUS_COR[p.status]}>
                  {STATUS_LABEL[p.status] ?? p.status}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
