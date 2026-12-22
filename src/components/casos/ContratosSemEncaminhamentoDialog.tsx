import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { formatDate } from "@/lib/format";
import { db, mensagemErro, migracaoPendente } from "@/lib/casos";
import { CasoFormDialog } from "./CasoFormDialog";

interface Linha {
  contrato_id: string;
  cliente_id: string;
  cliente_nome: string;
  tipo: string;
  data_assinatura: string | null;
  status: string;
  total: number;
}

const POR_PAGINA = 25;

/** Contratos ativos sem processo e sem caso: o "estoque" a encaminhar no mutirão. */
export function ContratosSemEncaminhamentoDialog({
  open, onOpenChange, onAlterado,
}: { open: boolean; onOpenChange: (v: boolean) => void; onAlterado?: () => void }) {
  const { isGestor, hasPermission } = useAuth();
  const podeCriar = isGestor || hasPermission("clientes", "criar") || hasPermission("controladoria", "criar");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [pagina, setPagina] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [novo, setNovo] = useState<Linha | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const { data, error } = await db.rpc("mutirao_contratos_sem_encaminhamento", { _limite: POR_PAGINA, _deslocamento: pagina * POR_PAGINA });
    if (error) {
      setAviso(migracaoPendente(error)
        ? "Esta lista depende da migration 20261206230000_juris_one_contratos_sem_encaminhamento.sql (docs/DEPLOYMENT.md)."
        : mensagemErro(error));
      setLinhas([]);
    } else {
      setAviso(null);
      setLinhas((data ?? []) as Linha[]);
    }
    setCarregando(false);
  }, [pagina]);

  useEffect(() => { if (open) carregar(); }, [open, carregar]);
  useEffect(() => { if (!open) setPagina(0); }, [open]);

  const total = Number(linhas[0]?.total ?? 0);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Contratos sem encaminhamento</DialogTitle>
            <DialogDescription>
              Contratos ativos sem processo e sem caso registrado. Registre o caso para que ele entre na Central pré-processual com responsável e próxima providência.
            </DialogDescription>
          </DialogHeader>
          {carregando ? (
            <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin" /></div>
          ) : aviso ? (
            <p className="py-6 text-sm text-muted-foreground">{aviso}</p>
          ) : linhas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum contrato pendente de encaminhamento. 🎉</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Tipo de honorário</TableHead>
                    <TableHead>Assinatura</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.map((l) => (
                    <TableRow key={l.contrato_id}>
                      <TableCell className="font-medium">
                        <Link to={`/clientes/${l.cliente_id}`} className="hover:underline" target="_blank">{l.cliente_nome}</Link>
                      </TableCell>
                      <TableCell className="capitalize">{l.tipo?.replace(/_/g, " ")}</TableCell>
                      <TableCell>{formatDate(l.data_assinatura)}</TableCell>
                      <TableCell className="capitalize">{l.status}</TableCell>
                      <TableCell className="text-right">
                        {podeCriar && (
                          <Button size="sm" variant="outline" onClick={() => setNovo(l)}>
                            <Plus className="w-4 h-4 mr-1" /> Registrar caso
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex items-center justify-between pt-2 text-sm text-muted-foreground">
                <span>{total} contrato(s)</span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior"><ChevronLeft className="w-4 h-4" /></Button>
                  <span>Página {pagina + 1} de {Math.max(1, Math.ceil(total / POR_PAGINA))}</span>
                  <Button size="sm" variant="outline" disabled={(pagina + 1) * POR_PAGINA >= total} onClick={() => setPagina((p) => p + 1)} aria-label="Próxima página"><ChevronRight className="w-4 h-4" /></Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <CasoFormDialog
        open={!!novo}
        onOpenChange={(v) => !v && setNovo(null)}
        clienteInicial={novo ? { id: novo.cliente_id, nome: novo.cliente_nome } : undefined}
        contratoInicialId={novo?.contrato_id}
        onSalvo={() => { toast.success("Contrato encaminhado para a Central pré-processual."); setNovo(null); carregar(); onAlterado?.(); }}
      />
    </>
  );
}
