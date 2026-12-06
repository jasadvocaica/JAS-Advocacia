import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useEquipeInterna } from "@/pages/controladoria/equipe";
import { ClientePicker } from "./ClientePicker";
import {
  AREAS, ETAPAS, MOTIVOS, ORIGENS_PENDENCIA, ORIGEM_SUGERIDA, CasoForm, CasoJuridico, Motivo,
  db, formDeCaso, formVazio, mensagemErro, payloadCaso, validarCaso,
} from "@/lib/casos";

interface Servico { id: string; nome: string; area: string | null }
interface Contrato { id: string; tipo: string; data_assinatura: string | null; status: string }

const NENHUM = "__nenhum__";

export function CasoFormDialog({
  open, onOpenChange, caso, clienteInicial, contratoInicialId, onSalvo,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  caso?: CasoJuridico | null;
  clienteInicial?: { id: string; nome: string };
  /** Pré-seleciona o contrato (ex.: vindo da lista de contratos sem encaminhamento). */
  contratoInicialId?: string;
  onSalvo?: (id: string) => void;
}) {
  const { equipe } = useEquipeInterna();
  const [f, setF] = useState<CasoForm>(formVazio());
  const [nomeCliente, setNomeCliente] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const editando = !!caso;

  useEffect(() => {
    if (!open) return;
    setErros({});
    if (caso) {
      setF(formDeCaso(caso));
      setNomeCliente(caso.clientes?.nome ?? "");
    } else {
      setF(formVazio({ cliente_id: clienteInicial?.id ?? "", contrato_id: contratoInicialId ?? "" }));
      setNomeCliente(clienteInicial?.nome ?? "");
    }
    db.from("catalogo_servicos").select("id, nome, area").order("nome").limit(500)
      .then(({ data }) => setServicos((data ?? []) as Servico[]));
  // Depende de valores primitivos: objetos recriados pelo componente pai não podem apagar o que está sendo digitado.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, caso?.id, clienteInicial?.id, clienteInicial?.nome, contratoInicialId]);

  useEffect(() => {
    if (!open || !f.cliente_id) { setContratos([]); return; }
    db.from("honorarios_contratos").select("id, tipo, data_assinatura, status")
      .eq("cliente_id", f.cliente_id).order("criado_em", { ascending: false }).limit(20)
      .then(({ data }) => setContratos((data ?? []) as Contrato[]));
  }, [open, f.cliente_id]);

  const set = <K extends keyof CasoForm>(k: K, v: CasoForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const etapasEditaveis = useMemo(() => ETAPAS.filter((e) => e.v !== "protocolado" || f.etapa === "protocolado"), [f.etapa]);

  async function salvar() {
    const e = validarCaso(f);
    // Em edição de caso já protocolado, a etapa vem do fluxo de protocolo.
    if (editando && caso?.etapa === "protocolado") delete e.etapa;
    setErros(e);
    if (Object.keys(e).length) { toast.error("Revise os campos destacados."); return; }
    setSalvando(true);
    try {
      const payload = payloadCaso(f);
      if (editando && caso) {
        const { error } = await db.from("casos_juridicos").update(payload).eq("id", caso.id);
        if (error) throw error;
        toast.success("Caso atualizado.");
        onSalvo?.(caso.id);
      } else {
        const { data, error } = await db.from("casos_juridicos").insert(payload).select("id").single();
        if (error) throw error;
        if (payload.servico_id) await db.rpc("casos_aplicar_checklist_servico", { _caso_id: data.id });
        toast.success("Caso registrado.");
        onSalvo?.(data.id);
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(mensagemErro(err));
    } finally {
      setSalvando(false);
    }
  }

  const Erro = ({ k }: { k: string }) => (erros[k] ? <p className="text-xs text-destructive mt-1">{erros[k]}</p> : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar caso" : "Novo caso contratado"}</DialogTitle>
          <DialogDescription>Campos com * são obrigatórios. Todo caso em andamento precisa de responsável, próxima providência e data de acompanhamento.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Cliente *</Label>
            <ClientePicker
              value={f.cliente_id}
              nomeInicial={nomeCliente}
              disabled={editando}
              invalid={!!erros.cliente_id}
              onChange={(id, nome) => { set("cliente_id", id); setNomeCliente(nome); set("contrato_id", ""); }}
            />
            <Erro k="cliente_id" />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="titulo">Nome do caso *</Label>
            <Input id="titulo" value={f.titulo} onChange={(e) => set("titulo", e.target.value)} placeholder="Ex.: BPC/LOAS idoso" />
            <Erro k="titulo" />
          </div>

          <div>
            <Label>Serviço do catálogo (gera o checklist)</Label>
            <Select
              value={f.servico_id || NENHUM}
              onValueChange={(v) => {
                const id = v === NENHUM ? "" : v;
                set("servico_id", id);
                const s = servicos.find((x) => x.id === id);
                if (s) setF((p) => ({ ...p, servico_id: id, tipo_acao: p.tipo_acao || s.nome, area: p.area || s.area || "" }));
              }}
            >
              <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Nenhum</SelectItem>
                {servicos.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Contrato vinculado</Label>
            <Select value={f.contrato_id || NENHUM} onValueChange={(v) => set("contrato_id", v === NENHUM ? "" : v)} disabled={!f.cliente_id}>
              <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Nenhum</SelectItem>
                {contratos.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.tipo} {c.data_assinatura ? `— ${new Date(c.data_assinatura + "T12:00").toLocaleDateString("pt-BR")}` : ""} ({c.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Área jurídica *</Label>
            <Select value={f.area || undefined} onValueChange={(v) => set("area", v)}>
              <SelectTrigger aria-invalid={!!erros.area}><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {Array.from(new Set([...AREAS, ...(f.area ? [f.area] : [])])).map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
            <Erro k="area" />
          </div>

          <div>
            <Label htmlFor="tipo_acao">Tipo de ação ou serviço *</Label>
            <Input id="tipo_acao" value={f.tipo_acao} onChange={(e) => set("tipo_acao", e.target.value)} />
            <Erro k="tipo_acao" />
          </div>

          <div>
            <Label htmlFor="data_contratacao">Data da contratação *</Label>
            <Input id="data_contratacao" type="date" value={f.data_contratacao} onChange={(e) => set("data_contratacao", e.target.value)} />
            <Erro k="data_contratacao" />
          </div>

          <div>
            <Label>Responsável *</Label>
            <Select value={f.responsavel_id || undefined} onValueChange={(v) => set("responsavel_id", v)}>
              <SelectTrigger aria-invalid={!!erros.responsavel_id}><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {equipe.map((m) => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Erro k="responsavel_id" />
          </div>

          <div>
            <Label>Etapa atual *</Label>
            <Select value={f.etapa} onValueChange={(v) => set("etapa", v as CasoForm["etapa"])} disabled={caso?.etapa === "protocolado"}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {etapasEditaveis.map((e) => <SelectItem key={e.v} value={e.v}>{e.l}</SelectItem>)}
              </SelectContent>
            </Select>
            <Erro k="etapa" />
          </div>

          <div>
            <Label htmlFor="prazo_interno">Prazo interno</Label>
            <Input id="prazo_interno" type="date" value={f.prazo_interno} onChange={(e) => set("prazo_interno", e.target.value)} />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="proxima">Próxima providência *</Label>
            <Input id="proxima" value={f.proxima_providencia} onChange={(e) => set("proxima_providencia", e.target.value)} placeholder="O que precisa ser feito a seguir?" />
            <Erro k="proxima_providencia" />
          </div>

          <div>
            <Label htmlFor="acomp">Data de acompanhamento *</Label>
            <Input id="acomp" type="date" value={f.data_acompanhamento} onChange={(e) => set("data_acompanhamento", e.target.value)} />
            <Erro k="data_acompanhamento" />
          </div>

          <div>
            <Label htmlFor="contato">Último contato com o cliente</Label>
            <Input id="contato" type="date" value={f.ultimo_contato} onChange={(e) => set("ultimo_contato", e.target.value)} />
          </div>

          <div>
            <Label>Motivo da pendência</Label>
            <Select
              value={f.motivo_pendencia || NENHUM}
              onValueChange={(v) => {
                const m = v === NENHUM ? "" : v;
                setF((p) => ({ ...p, motivo_pendencia: m, pendencia_origem: m ? (p.pendencia_origem || ORIGEM_SUGERIDA[m as Motivo] || "") : "" }));
              }}
            >
              <SelectTrigger><SelectValue placeholder="Sem pendência" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NENHUM}>Sem pendência</SelectItem>
                {MOTIVOS.map((m) => <SelectItem key={m.v} value={m.v}>{m.l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>A pendência depende de</Label>
            <Select value={f.pendencia_origem || undefined} onValueChange={(v) => set("pendencia_origem", v)} disabled={!f.motivo_pendencia}>
              <SelectTrigger aria-invalid={!!erros.pendencia_origem}><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                {ORIGENS_PENDENCIA.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}
              </SelectContent>
            </Select>
            <Erro k="pendencia_origem" />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="docs">Documentos faltantes</Label>
            <Textarea id="docs" rows={2} value={f.documentos_faltantes} onChange={(e) => set("documentos_faltantes", e.target.value)} />
          </div>

          {f.etapa === "suspenso" && (
            <div className="sm:col-span-2">
              <Label htmlFor="susp">Justificativa da suspensão *</Label>
              <Textarea id="susp" rows={2} value={f.justificativa_suspensao} onChange={(e) => set("justificativa_suspensao", e.target.value)} />
              <Erro k="justificativa_suspensao" />
            </div>
          )}
          {f.etapa === "encerrado" && (
            <div className="sm:col-span-2">
              <Label htmlFor="enc">Motivo do encerramento/cancelamento *</Label>
              <Textarea id="enc" rows={2} value={f.motivo_encerramento} onChange={(e) => set("motivo_encerramento", e.target.value)} />
              <Erro k="motivo_encerramento" />
            </div>
          )}

          <div className="sm:col-span-2 flex items-center gap-3">
            <Switch id="risco" checked={f.risco_juridico} onCheckedChange={(v) => set("risco_juridico", v)} />
            <Label htmlFor="risco">Há risco jurídico identificado (prescrição, decadência, prazo)</Label>
          </div>
          {f.risco_juridico && (
            <div className="sm:col-span-2">
              <Label htmlFor="riscos">Descreva o risco</Label>
              <Textarea id="riscos" rows={2} value={f.riscos} onChange={(e) => set("riscos", e.target.value)} />
            </div>
          )}

          <div className="sm:col-span-2">
            <Label htmlFor="obs">Observações internas</Label>
            <Textarea id="obs" rows={2} value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
            <Erro k="observacoes" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>
            {salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {editando ? "Salvar alterações" : "Registrar caso"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
