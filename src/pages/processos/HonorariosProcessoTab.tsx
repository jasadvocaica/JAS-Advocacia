import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DollarSign, Loader2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { formatBRL, formatDate } from "@/lib/format";

const TIPO_LABEL: Record<string, string> = {
  fixo: "Fixo",
  exito: "Êxito",
  misto: "Misto",
  mensalidade: "Mensalidade",
};

interface ContratoResumo {
  id: string;
  tipo: string;
  status: string;
  valor_fixo: number | null;
  percentual_exito: number | null;
  total_parcelas: number | null;
  data_assinatura: string | null;
}

/**
 * Honorários do processo: mostra os contratos ligados a este caso e um atalho para
 * lançar o honorário já com o cliente e o processo preenchidos.
 */
export default function HonorariosProcessoTab({ processoId, clienteId }: { processoId: string; clienteId: string }) {
  const [contratos, setContratos] = useState<ContratoResumo[] | null>(null);
  const novo = `/financeiro/contratos/novo?cliente=${encodeURIComponent(clienteId)}&processo=${encodeURIComponent(processoId)}`;

  useEffect(() => {
    let ativo = true;
    supabase
      .from("honorarios_contratos")
      .select("id, tipo, status, valor_fixo, percentual_exito, total_parcelas, data_assinatura")
      .eq("processo_id", processoId)
      .order("criado_em", { ascending: false })
      .then(({ data }) => {
        if (ativo) setContratos((data ?? []) as ContratoResumo[]);
      });
    return () => {
      ativo = false;
    };
  }, [processoId]);

  if (contratos === null) {
    return (
      <Card className="py-10 text-center">
        <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
      </Card>
    );
  }

  if (contratos.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={DollarSign}
          title="Nenhum honorário lançado para este processo"
          description="Lance o honorário combinado para o Financeiro mostrar o que há a receber deste caso."
          actions={[{ label: "Lançar honorário", icon: Plus, to: novo }]}
        />
      </Card>
    );
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-sm">Honorários deste processo</h3>
        <Button size="sm" variant="outline" asChild>
          <Link to={novo}><Plus className="w-4 h-4" /> Lançar outro</Link>
        </Button>
      </div>
      <ul className="divide-y rounded-md border">
        {contratos.map((c) => (
          <li key={c.id}>
            <Link to={`/financeiro/contratos/${c.id}`} className="flex flex-wrap items-center gap-2 p-3 hover:bg-muted/40">
              <Badge variant="outline">{TIPO_LABEL[c.tipo] ?? c.tipo}</Badge>
              <span className="font-medium">
                {c.valor_fixo ? formatBRL(c.valor_fixo) : null}
                {c.valor_fixo && c.percentual_exito ? " + " : null}
                {c.percentual_exito ? `${c.percentual_exito}% de êxito` : null}
                {!c.valor_fixo && !c.percentual_exito ? "Valor a definir" : null}
              </span>
              {c.total_parcelas && c.total_parcelas > 1 && (
                <span className="text-xs text-muted-foreground">em {c.total_parcelas} parcelas</span>
              )}
              <span className="ml-auto text-xs text-muted-foreground">
                {c.data_assinatura ? `assinado em ${formatDate(c.data_assinatura)}` : ""} · {c.status}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
