import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FolderKanban } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CasoJuridico, ETAPAS_FINAIS, db, hojeISO, rotuloEtapa } from "@/lib/casos";

/** Quantos dias à frente o painel mostra acompanhamentos. */
const JANELA_DIAS = 3;

type Linha = Pick<CasoJuridico, "id" | "titulo" | "etapa" | "proxima_providencia" | "data_acompanhamento" | "risco_juridico" | "clientes">;

/**
 * "Meus casos para acompanhar": casos pré-processuais da pessoa com acompanhamento
 * vencido, hoje ou nos próximos dias. Some sozinho se o módulo ainda não foi ativado no banco.
 */
export function MeusCasosCard({ userId, className }: { userId: string; className?: string }) {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancel = false;
    const limite = hojeISO(new Date(Date.now() + JANELA_DIAS * 86_400_000));
    db.from("casos_juridicos")
      .select("id, titulo, etapa, proxima_providencia, data_acompanhamento, risco_juridico, clientes(nome)", { count: "exact" })
      .eq("responsavel_id", userId)
      .not("etapa", "in", `(${ETAPAS_FINAIS.join(",")})`)
      .lte("data_acompanhamento", limite)
      .order("data_acompanhamento", { ascending: true })
      .limit(8)
      .then(({ data, count, error }) => {
        if (cancel) return;
        if (error) { setLinhas(null); return; }
        setLinhas((data ?? []) as unknown as Linha[]);
        setTotal(count ?? 0);
      });
    return () => { cancel = true; };
  }, [userId]);

  if (linhas === null) return null;
  const hoje = hojeISO();
  const vencidos = linhas.filter((l) => l.data_acompanhamento && l.data_acompanhamento < hoje).length;

  return (
    <Card className={cn("p-5 shadow-none", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Meus casos para acompanhar</h2>
          <p className="text-xs text-muted-foreground">
            {total === 0 ? "Nada vencendo nos próximos dias" : `${total} caso(s) até ${formatDate(hojeISO(new Date(Date.now() + JANELA_DIAS * 86_400_000)))}`}
            {vencidos > 0 && <span className="text-destructive font-medium"> · {vencidos} vencido(s)</span>}
          </p>
        </div>
        <Link to="/pre-processual?filtro=meus" className="text-xs font-medium text-primary hover:underline">Ver todos</Link>
      </div>
      {linhas.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Tudo em dia nos casos pré-processuais.</p>
      ) : (
        <div className="space-y-1.5">
          {linhas.map((c) => {
            const atrasado = !!c.data_acompanhamento && c.data_acompanhamento < hoje;
            const ehHoje = c.data_acompanhamento === hoje;
            return (
              <Link key={c.id} to={`/pre-processual?caso=${c.id}`}
                className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2.5 transition-colors hover:bg-muted/50">
                <FolderKanban className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.clientes?.nome ?? "—"} · {c.titulo}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.proxima_providencia} · {rotuloEtapa(c.etapa)}</p>
                </div>
                {c.risco_juridico && <Badge variant="destructive" className="text-[10px]">Risco</Badge>}
                <span className={cn("shrink-0 text-[11px] font-medium", atrasado ? "text-destructive" : ehHoje ? "text-warning" : "text-muted-foreground")}>
                  {atrasado ? `Vencido ${formatDate(c.data_acompanhamento)}` : ehHoje ? "Hoje" : formatDate(c.data_acompanhamento)}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );
}
