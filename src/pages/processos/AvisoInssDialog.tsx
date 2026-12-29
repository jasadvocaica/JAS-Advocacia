import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useEquipeInterna } from "@/pages/controladoria/equipe";
import { dataCurta } from "@/lib/prazos-forenses";
import { tarefaDoAviso, textoDaFase, type AvisoInss } from "@/lib/pedidos-inss";
import type { PedidoInss } from "./PedidosInss";

interface Props {
  pedido: PedidoInss;
  tipo: AvisoInss;
  podeEditarPedido: boolean;
  onFechar: () => void;
  onSalvo: () => void;
}

/** Exigência ou negativa do INSS: a data da ciência vira prazo na Controladoria. */
export function AvisoInssDialog({ pedido, tipo, podeEditarPedido, onFechar, onSalvo }: Props) {
  const { user } = useAuth();
  const { equipe } = useEquipeInterna();
  const [ciencia, setCiencia] = useState(format(new Date(), "yyyy-MM-dd"));
  const [detalhe, setDetalhe] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [salvando, setSalvando] = useState(false);
  const exigencia = tipo === "exigencia";
  const nome = pedido.clientes?.nome ?? "cliente";

  useEffect(() => {
    if (responsavel || !equipe.length) return;
    const sugerido = [pedido.responsavel_id, user?.id].find((id) => id && equipe.some((m) => m.id === id));
    if (sugerido) setResponsavel(sugerido);
  }, [equipe, pedido.responsavel_id, user?.id, responsavel]);

  const tarefa = useMemo(() => {
    try { return tarefaDoAviso({ tipo, ciencia, nomeCliente: nome, detalhe }); } catch { return null; }
  }, [tipo, ciencia, nome, detalhe]);

  async function salvar() {
    if (!tarefa) return toast.error("Informe a data da ciência.");
    if (!responsavel) return toast.error("Escolha quem cuida.");
    setSalvando(true);
    const { data: id, error } = await supabase.rpc("salvar_item_controladoria", {
      _item_id: null as unknown as string,
      _item: {
        ...tarefa,
        data_vencimento: new Date(`${tarefa.data_prazo_interno}T00:00:00`).toISOString(),
        tipo: "prazo_fatal", status: "pendente", prioridade: "alta",
        cliente_id: pedido.cliente_id, processo_id: pedido.id, responsavel_id: responsavel,
        antecedencia_interna_dias: 5, prazo_conferido: false, visivel_parceiro: false, origem: "perfil_processo",
      },
      _corresponsaveis: [],
    });
    if (error || !id) {
      setSalvando(false);
      return toast.error("Não consegui criar o prazo. Nada foi salvo.");
    }
    let avisoFase = "";
    if (podeEditarPedido) {
      const { data, error: erroFase } = await supabase.from("processos")
        .update({ fase_administrativa: textoDaFase(exigencia ? "exigencia" : "indeferido") }).eq("id", pedido.id).select("id");
      if (erroFase || !data?.length) avisoFase = "O prazo foi criado, mas a situação do pedido não mudou. Mude na lista.";
    }
    setSalvando(false);
    if (avisoFase) toast.warning(avisoFase);
    else toast.success(`Prazo criado para ${dataCurta(tarefa.data_prazo_judicial)}`);
    onSalvo();
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onFechar(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{exigencia ? "Exigência do INSS" : "Pedido negado"}</DialogTitle>
          <DialogDescription>{nome}. O sistema cria o prazo de 30 dias corridos na Controladoria.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="inss-ciencia">Data da ciência</Label><Input id="inss-ciencia" type="date" value={ciencia} onChange={(e) => setCiencia(e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="inss-resp">Quem cuida</Label>
              <Select value={responsavel} onValueChange={setResponsavel}>
                <SelectTrigger id="inss-resp"><SelectValue placeholder="Escolha" /></SelectTrigger>
                <SelectContent>{equipe.map((m) => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inss-detalhe">{exigencia ? "O que o INSS pediu" : "Motivo da negativa"}</Label>
            <Textarea id="inss-detalhe" rows={3} value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
          </div>
          {tarefa && (
            <p className="rounded-md border border-border p-3 text-sm">
              Prazo: <strong>{dataCurta(tarefa.data_prazo_judicial)}</strong>. Meta da equipe: {dataCurta(tarefa.data_prazo_interno)}.
              <span className="block text-xs text-muted-foreground">Confira a data no Meu INSS antes de marcar como conferido.</span>
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando || !tarefa}>{salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Criar prazo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
