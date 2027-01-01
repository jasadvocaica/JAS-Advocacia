import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, AlertTriangle, ListChecks, Sparkles, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Diagnostico {
  total: number;
  incompletos_total: number;
  por_campo: { cpf: number; telefone: number; nascimento: number; endereco: number };
  incompletos: { id: string; nome: string; faltando: string[] }[];
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export default function CadastrosPendentesDialog({ open, onOpenChange }: Props) {
  const [loading, setLoading] = useState(false);
  const [diag, setDiag] = useState<Diagnostico | null>(null);

  useEffect(() => {
    if (!open) return;
    setDiag(null);
    setLoading(true);
    (async () => {
      try {
        const diagRes = await supabase.functions.invoke("cadastros-pendentes-diagnostico", { body: {} });
        if (diagRes.error) throw diagRes.error;
        setDiag(diagRes.data as Diagnostico);
      } catch (e: any) {
        toast.error("Falha no diagnóstico", { description: e?.message });
      } finally {
        setLoading(false);
      }
    })();
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gold" /> Diagnóstico de cadastros
          </DialogTitle>
          <DialogDescription>
            A Bia varre todos os clientes ativos e identifica os que estão com CPF, telefone, nascimento ou endereço faltando.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-gold" />
          </div>
        ) : !diag ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Sem dados.</p>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Total ativos" value={diag.total} />
              <Stat label="Incompletos" value={diag.incompletos_total} accent />
              <Stat label="Sem CPF" value={diag.por_campo.cpf} />
              <Stat label="Sem telefone" value={diag.por_campo.telefone} />
              <Stat label="Sem nascimento" value={diag.por_campo.nascimento} />
              <Stat label="Sem endereço" value={diag.por_campo.endereco} />
            </div>

            <div className="border rounded-md flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-2 border-b text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <ListChecks className="w-3.5 h-3.5" /> Clientes incompletos ({diag.incompletos.length}{diag.incompletos_total > diag.incompletos.length ? ` de ${diag.incompletos_total}` : ""})
              </div>
              <ScrollArea className="flex-1">
                {diag.incompletos.length === 0 ? (
                  <p className="p-6 text-sm text-center text-muted-foreground">
                    🎉 Todos os cadastros estão completos!
                  </p>
                ) : (
                  <ul className="divide-y">
                    {diag.incompletos.map((c) => (
                      <li key={c.id} className="px-3 py-2 flex items-center gap-2 text-sm">
                        <Link to={`/clientes/${c.id}`} className="font-medium hover:text-gold flex-1 truncate inline-flex items-center gap-1">
                          {c.nome} <ExternalLink className="w-3 h-3 opacity-60" />
                        </Link>
                        <div className="flex flex-wrap gap-1 justify-end">
                          {c.faltando.map((f) => (
                            <Badge key={f} variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/30">
                              {f}
                            </Badge>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </ScrollArea>
            </div>

            {diag.incompletos_total > 0 && (
              <Button variant="gold" asChild className="w-full">
                <Link to="/clientes/completar" onClick={() => onOpenChange(false)}>
                  <ListChecks className="w-4 h-4" /> Completar os cadastros, um por vez
                </Link>
              </Button>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`rounded-md border p-2 ${accent ? "bg-amber-500/10 border-amber-500/30" : "bg-card"}`}>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-lg font-display ${accent ? "text-amber-700" : ""}`}>{value}</p>
    </div>
  );
}
