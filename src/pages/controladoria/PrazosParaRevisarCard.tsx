import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { dataCurta, nomeDoForo, prazosParaRevisar, type FeriadoCadastrado, type PrazoLancado } from "@/lib/prazos-forenses";
import type { ControladoriaItem } from "./types";

interface Props { itens: ControladoriaItem[]; onSelecionar: (id: string) => void }

/** Prazos já lançados cuja data difere da contagem nova. Só mostra: nenhuma data é alterada. */
export function PrazosParaRevisarCard({ itens, onSelecionar }: Props) {
  const [apoio, setApoio] = useState<{ tipos: Map<string, { dias: number; dias_uteis: boolean }>; feriados: FeriadoCadastrado[] } | null>(null);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    let vivo = true;
    void Promise.all([
      supabase.from("tipos_prazo").select("id, dias, dias_uteis"),
      supabase.from("feriados").select("data, descricao, tipo, uf, cidade"),
    ]).then(([t, f]) => {
      if (!vivo || t.error || f.error) return;
      setApoio({ tipos: new Map((t.data ?? []).map((x) => [x.id, x])), feriados: (f.data ?? []) as FeriadoCadastrado[] });
    });
    return () => { vivo = false; };
  }, []);

  const lista = useMemo(() => {
    if (!apoio) return [];
    const entrada: PrazoLancado[] = itens.map((i) => ({
      id: i.id, titulo: i.titulo, tipo: i.tipo, status: i.status,
      data_intimacao: i.data_intimacao, data_prazo_judicial: i.data_prazo_judicial, prazo_conferido: i.prazo_conferido,
      numero_cnj: i.processo?.numero_cnj, comarca: i.processo?.comarca,
      tipoPrazo: i.tipo_prazo_id ? apoio.tipos.get(i.tipo_prazo_id) ?? null : null,
    }));
    return prazosParaRevisar(entrada, format(new Date(), "yyyy-MM-dd"), apoio.feriados);
  }, [itens, apoio]);

  if (!lista.length) return null;
  const risco = lista.filter((l) => l.risco).length;

  return (
    <Card className="p-4">
      <button type="button" className="flex w-full items-start gap-2 text-left" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-warning" />
        <span className="flex-1">
          <span className="block text-sm font-semibold">
            {lista.length === 1 ? "1 prazo lançado merece revisão" : `${lista.length} prazos lançados merecem revisão`}
          </span>
          <span className="block text-xs text-muted-foreground">
            A contagem com recesso e feriados deu outra data. Nada foi alterado.
            {risco > 0 && ` ${risco === 1 ? "1 pode estar" : `${risco} podem estar`} com data depois do prazo.`}
          </span>
        </span>
        {aberto ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
      </button>
      {aberto && (
        <ul className="mt-3 divide-y divide-border">
          {lista.map((l) => (
            <li key={l.item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium break-words">{l.item.titulo}</p>
                <p className="text-xs text-muted-foreground">
                  Lançado para {dataCurta(l.lancada)}. A nova conta dá {dataCurta(l.recalculada)} em {nomeDoForo(l.foro)}.
                </p>
                <p className={l.risco ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>
                  {l.dependeDe.length > 0
                    ? `A data lançada só vale se o tribunal parar em ${l.dependeDe.map((d) => dataCurta(d.data)).join(", ")}. Confira primeiro.`
                    : l.risco ? "A data lançada fica depois do prazo. Confira primeiro." : "A data lançada fica antes do prazo, então não há perda."}
                  {l.item.prazo_conferido && " Alguém da equipe já conferiu a data lançada."}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => onSelecionar(l.item.id)}>Abrir</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
