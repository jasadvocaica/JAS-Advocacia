import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { AlertTriangle, Gavel, Loader2, Pencil, Plus, ExternalLink } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEquipeInterna } from "@/pages/controladoria/equipe";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  CASO_SELECT, CasoJuridico, ROTULO_ALERTA, alertasDoCaso, db, hojeISO, legivelHistorico, mensagemErro,
  rotuloEtapa, rotuloMotivo, rotuloOrigem,
} from "@/lib/casos";
import { CasoFormDialog } from "./CasoFormDialog";

interface ItemChecklist { id: string; descricao: string; concluido: boolean; obrigatorio: boolean; ordem: number }
interface Evento { id: string; tipo: string; descricao: string; criado_em: string; autor_id: string | null }
interface Tarefa { id: string; titulo: string; status: string; data_vencimento: string; responsavel_id: string | null }

export function CasoDetalheSheet({
  casoId, onOpenChange, onAlterado,
}: { casoId: string | null; onOpenChange: (v: boolean) => void; onAlterado?: () => void }) {
  const { user, hasPermission, isGestor } = useAuth();
  const { equipe } = useEquipeInterna();
  const nome = (id: string | null) => equipe.find((m) => m.id === id)?.nome ?? "—";
  const podeEditar = isGestor || hasPermission("clientes", "editar") || hasPermission("controladoria", "editar");

  const [caso, setCaso] = useState<CasoJuridico | null>(null);
  const [checklist, setChecklist] = useState<ItemChecklist[]>([]);
  const [historico, setHistorico] = useState<Evento[]>([]);
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [editar, setEditar] = useState(false);
  const [novoItem, setNovoItem] = useState("");
  const [nota, setNota] = useState("");
  const [protocolo, setProtocolo] = useState({ aberto: false, numero: "", tipo: "judicial", data: hojeISO(), salvando: false });
  const [tarefa, setTarefa] = useState({ aberto: false, titulo: "", responsavel_id: "", prazo: "", salvando: false });
  const [rapido, setRapido] = useState({ providencia: "", data: "", salvando: false });

  const carregar = useCallback(async () => {
    if (!casoId) return;
    setCarregando(true);
    const [c, ck, h, t] = await Promise.all([
      db.from("casos_juridicos").select(CASO_SELECT).eq("id", casoId).maybeSingle(),
      db.from("casos_checklist").select("id, descricao, concluido, obrigatorio, ordem").eq("caso_id", casoId).order("ordem").order("criado_em"),
      db.from("casos_historico").select("id, tipo, descricao, criado_em, autor_id").eq("caso_id", casoId).order("criado_em", { ascending: false }).limit(100),
      db.from("controladoria_itens").select("id, titulo, status, data_vencimento, responsavel_id").eq("caso_id", casoId).order("data_vencimento"),
    ]);
    if (c.error) toast.error(mensagemErro(c.error));
    setCaso((c.data as unknown as CasoJuridico) ?? null);
    setChecklist((ck.data ?? []) as ItemChecklist[]);
    setHistorico((h.data ?? []) as Evento[]);
    setTarefas((t.data ?? []) as Tarefa[]);
    setCarregando(false);
  }, [casoId]);

  useEffect(() => { if (casoId) carregar(); else setCaso(null); }, [casoId, carregar]);
  useEffect(() => {
    setRapido({ providencia: caso?.proxima_providencia ?? "", data: caso?.data_acompanhamento ?? "", salvando: false });
  }, [caso?.id, caso?.proxima_providencia, caso?.data_acompanhamento]);

  async function salvarAcompanhamento() {
    if (!casoId) return;
    if (!rapido.providencia.trim() || !rapido.data) { toast.error("Informe a próxima providência e a data de acompanhamento."); return; }
    setRapido((r) => ({ ...r, salvando: true }));
    const { error } = await db.from("casos_juridicos")
      .update({ proxima_providencia: rapido.providencia.trim(), data_acompanhamento: rapido.data })
      .eq("id", casoId);
    setRapido((r) => ({ ...r, salvando: false }));
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success("Acompanhamento atualizado.");
    alterado();
  }

  const alterado = () => { carregar(); onAlterado?.(); };

  async function alternarItem(item: ItemChecklist, v: boolean) {
    setChecklist((l) => l.map((i) => (i.id === item.id ? { ...i, concluido: v } : i)));
    const { error } = await db.from("casos_checklist").update({ concluido: v }).eq("id", item.id);
    if (error) { toast.error(mensagemErro(error)); carregar(); } else alterado();
  }

  async function adicionarItem() {
    if (!novoItem.trim() || !casoId) return;
    const { error } = await db.from("casos_checklist").insert({ caso_id: casoId, descricao: novoItem.trim(), ordem: checklist.length + 1 });
    if (error) toast.error(mensagemErro(error)); else { setNovoItem(""); carregar(); }
  }

  async function registrarNota(tipo: "nota" | "contato") {
    if (!casoId || !user) return;
    const texto = nota.trim() || (tipo === "contato" ? "Contato realizado com o cliente" : "");
    if (!texto) return;
    const { error } = await db.from("casos_historico").insert({ caso_id: casoId, autor_id: user.id, tipo, descricao: texto });
    if (error) { toast.error(mensagemErro(error)); return; }
    if (tipo === "contato") await db.from("casos_juridicos").update({ ultimo_contato: hojeISO() }).eq("id", casoId);
    setNota("");
    toast.success(tipo === "contato" ? "Contato registrado." : "Nota registrada.");
    alterado();
  }

  async function confirmarProtocolo() {
    if (!casoId) return;
    if (!protocolo.numero.trim()) { toast.error("Informe o número do processo ou protocolo."); return; }
    setProtocolo((p) => ({ ...p, salvando: true }));
    const { error } = await db.rpc("protocolar_caso", {
      _caso_id: casoId, _numero: protocolo.numero.trim(), _tipo: protocolo.tipo, _protocolado_em: protocolo.data,
    });
    setProtocolo((p) => ({ ...p, salvando: false }));
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success("Protocolo confirmado. O caso agora está em acompanhamento processual.");
    setProtocolo({ aberto: false, numero: "", tipo: "judicial", data: hojeISO(), salvando: false });
    alterado();
  }

  async function criarTarefa() {
    if (!caso || !tarefa.titulo.trim() || !tarefa.responsavel_id || !tarefa.prazo) {
      toast.error("Informe título, responsável e prazo da tarefa."); return;
    }
    setTarefa((t) => ({ ...t, salvando: true }));
    const { error } = await db.from("controladoria_itens").insert({
      tipo: "tarefa",
      titulo: tarefa.titulo.trim(),
      descricao: `Caso: ${caso.titulo}`,
      prioridade: caso.risco_juridico ? "alta" : "media",
      data_vencimento: new Date(`${tarefa.prazo}T18:00:00`).toISOString(),
      cliente_id: caso.cliente_id,
      processo_id: caso.processo_id,
      caso_id: caso.id,
      responsavel_id: tarefa.responsavel_id,
      origem: "controladoria",
      criado_por: user?.id ?? null,
    });
    setTarefa((t) => ({ ...t, salvando: false }));
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success("Tarefa criada na central de tarefas (Controladoria).");
    setTarefa({ aberto: false, titulo: "", responsavel_id: "", prazo: "", salvando: false });
    carregar();
  }

  const feitos = checklist.filter((i) => i.concluido).length;
  const alertas = caso ? alertasDoCaso(caso) : [];
  const finalizado = caso?.etapa === "protocolado" || caso?.etapa === "encerrado";

  return (
    <Sheet open={!!casoId} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        {carregando && !caso ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : !caso ? (
          <p className="py-12 text-center text-muted-foreground">Caso não encontrado ou sem permissão.</p>
        ) : (
          <div className="space-y-5">
            <SheetHeader>
              <SheetTitle className="pr-8">{caso.titulo}</SheetTitle>
              <SheetDescription>
                <Link to={`/clientes/${caso.cliente_id}`} className="underline">{caso.clientes?.nome ?? "Cliente"}</Link>
                {" · "}{caso.area} · {caso.tipo_acao}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{rotuloEtapa(caso.etapa)}</Badge>
              {alertas.map((a) => (
                <Badge key={a} variant={a === "acompanhamento_hoje" ? "outline" : "destructive"}>{ROTULO_ALERTA[a]}</Badge>
              ))}
            </div>

            {podeEditar && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditar(true)}><Pencil className="w-4 h-4 mr-1" /> Editar / mover etapa</Button>
                {!finalizado && (
                  <Button size="sm" variant="outline" onClick={() => setTarefa((t) => ({ ...t, aberto: true, responsavel_id: caso.responsavel_id ?? "" }))}>
                    <Plus className="w-4 h-4 mr-1" /> Criar tarefa
                  </Button>
                )}
                {!finalizado && (
                  <Button size="sm" onClick={() => setProtocolo((p) => ({ ...p, aberto: true }))}><Gavel className="w-4 h-4 mr-1" /> Confirmar protocolo</Button>
                )}
                {caso.processo_id && (
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/processos/${caso.processo_id}`}><ExternalLink className="w-4 h-4 mr-1" /> Abrir processo</Link>
                  </Button>
                )}
              </div>
            )}

            {podeEditar && !finalizado && (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <p className="text-sm font-semibold">Atualizar acompanhamento</p>
                <Input aria-label="Próxima providência" placeholder="Próxima providência" value={rapido.providencia}
                  onChange={(e) => setRapido((r) => ({ ...r, providencia: e.target.value }))} />
                <div className="flex flex-wrap items-center gap-2">
                  <Input aria-label="Acompanhar em" type="date" className="w-[170px]" value={rapido.data}
                    onChange={(e) => setRapido((r) => ({ ...r, data: e.target.value }))} />
                  {[2, 7, 15].map((d) => (
                    <Button key={d} type="button" size="sm" variant="outline"
                      onClick={() => setRapido((r) => ({ ...r, data: hojeISO(new Date(Date.now() + d * 86_400_000)) }))}>
                      +{d} dias
                    </Button>
                  ))}
                  <Button size="sm" className="ml-auto" onClick={salvarAcompanhamento} disabled={rapido.salvando}>
                    {rapido.salvando && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Salvar
                  </Button>
                </div>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Campo rotulo="Responsável" valor={nome(caso.responsavel_id)} />
              <Campo rotulo="Contratação" valor={formatDate(caso.data_contratacao)} />
              <Campo rotulo="Próxima providência" valor={caso.proxima_providencia ?? "—"} destaque className="col-span-2" />
              <Campo rotulo="Acompanhar em" valor={formatDate(caso.data_acompanhamento)} destaque />
              <Campo rotulo="Prazo interno" valor={formatDate(caso.prazo_interno)} />
              <Campo rotulo="Motivo da pendência" valor={caso.motivo_pendencia ? rotuloMotivo(caso.motivo_pendencia) : "Sem pendência"} />
              <Campo rotulo="Depende de" valor={rotuloOrigem(caso.pendencia_origem)} />
              <Campo rotulo="Último contato" valor={formatDate(caso.ultimo_contato)} />
              <Campo rotulo="Última atualização" valor={new Date(caso.atualizado_em).toLocaleString("pt-BR")} />
              {caso.documentos_faltantes && <Campo rotulo="Documentos faltantes" valor={caso.documentos_faltantes} className="col-span-2" />}
              {caso.risco_juridico && (
                <div className="col-span-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                  <p className="flex items-center gap-1 font-medium text-destructive"><AlertTriangle className="w-4 h-4" /> Risco jurídico</p>
                  <p className="mt-1">{caso.riscos || "Sem descrição."}</p>
                </div>
              )}
              {caso.justificativa_suspensao && <Campo rotulo="Justificativa da suspensão" valor={caso.justificativa_suspensao} className="col-span-2" />}
              {caso.motivo_encerramento && <Campo rotulo="Motivo do encerramento" valor={caso.motivo_encerramento} className="col-span-2" />}
              {caso.protocolo_numero && <Campo rotulo="Protocolo" valor={`${caso.protocolo_numero} em ${formatDate(caso.protocolado_em)}`} className="col-span-2" />}
              {caso.observacoes && <Campo rotulo="Observações" valor={caso.observacoes} className="col-span-2" />}
            </dl>

            <Separator />
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Checklist</h3>
                <span className="text-xs text-muted-foreground">{feitos}/{checklist.length}</span>
              </div>
              {checklist.length > 0 && <Progress value={(100 * feitos) / checklist.length} className="h-1.5 mb-3" />}
              <ul className="space-y-2">
                {checklist.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 text-sm">
                    <Checkbox id={`ck-${i.id}`} checked={i.concluido} disabled={!podeEditar} onCheckedChange={(v) => alternarItem(i, v === true)} />
                    <label htmlFor={`ck-${i.id}`} className={cn(i.concluido && "line-through text-muted-foreground")}>
                      {i.descricao}{!i.obrigatorio && <span className="text-xs text-muted-foreground"> (opcional)</span>}
                    </label>
                  </li>
                ))}
                {checklist.length === 0 && <li className="text-sm text-muted-foreground">Nenhum item. Escolha um serviço do catálogo ao editar ou adicione itens.</li>}
              </ul>
              {podeEditar && (
                <div className="flex gap-2 mt-3">
                  <Input placeholder="Novo item do checklist" value={novoItem} onChange={(e) => setNovoItem(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") adicionarItem(); }} />
                  <Button variant="outline" onClick={adicionarItem}>Adicionar</Button>
                </div>
              )}
            </section>

            <Separator />
            <section>
              <h3 className="font-semibold mb-2">Tarefas vinculadas</h3>
              {tarefas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma tarefa vinculada.</p> : (
                <ul className="space-y-1 text-sm">
                  {tarefas.map((t) => (
                    <li key={t.id} className="flex justify-between gap-2">
                      <span>{t.titulo} <span className="text-muted-foreground">— {nome(t.responsavel_id)}</span></span>
                      <span className="text-muted-foreground whitespace-nowrap">{formatDate(t.data_vencimento)} · {t.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <Separator />
            <section>
              <h3 className="font-semibold mb-2">Histórico de atividades</h3>
              <Textarea rows={2} placeholder="Registrar nota ou resumo do contato" value={nota} onChange={(e) => setNota(e.target.value)} />
              <div className="flex gap-2 mt-2">
                <Button size="sm" variant="outline" onClick={() => registrarNota("nota")} disabled={!nota.trim()}>Registrar nota</Button>
                <Button size="sm" variant="outline" onClick={() => registrarNota("contato")}>Registrar contato com cliente</Button>
              </div>
              <ol className="mt-4 space-y-3 border-l pl-4">
                {historico.map((h) => (
                  <li key={h.id} className="text-sm">
                    <p>{legivelHistorico(h.descricao)}</p>
                    <p className="text-xs text-muted-foreground">{new Date(h.criado_em).toLocaleString("pt-BR")} · {nome(h.autor_id)}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}

        <CasoFormDialog open={editar} onOpenChange={setEditar} caso={caso} onSalvo={alterado} />

        <Dialog open={protocolo.aberto} onOpenChange={(v) => setProtocolo((p) => ({ ...p, aberto: v }))}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar protocolo</DialogTitle>
              <DialogDescription>
                Confirme somente após o protocolo efetivo. Se o número já existir no sistema para este cliente, o caso será vinculado ao processo existente — nada é duplicado.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Tipo</Label>
                <Select value={protocolo.tipo} onValueChange={(v) => setProtocolo((p) => ({ ...p, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="judicial">Judicial</SelectItem>
                    <SelectItem value="administrativo">Administrativo (ex.: INSS)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="num">Número do processo ou protocolo *</Label>
                <Input id="num" value={protocolo.numero} onChange={(e) => setProtocolo((p) => ({ ...p, numero: e.target.value }))} />
              </div>
              <div>
                <Label htmlFor="dt">Data do protocolo</Label>
                <Input id="dt" type="date" value={protocolo.data} onChange={(e) => setProtocolo((p) => ({ ...p, data: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setProtocolo((p) => ({ ...p, aberto: false }))}>Cancelar</Button>
              <Button onClick={confirmarProtocolo} disabled={protocolo.salvando}>
                {protocolo.salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Confirmar protocolo
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={tarefa.aberto} onOpenChange={(v) => setTarefa((t) => ({ ...t, aberto: v }))}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova tarefa do caso</DialogTitle>
              <DialogDescription>A tarefa aparece na Controladoria e no painel da responsável.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor="tt">Título *</Label>
                <Input id="tt" value={tarefa.titulo} onChange={(e) => setTarefa((t) => ({ ...t, titulo: e.target.value }))} />
              </div>
              <div>
                <Label>Responsável *</Label>
                <Select value={tarefa.responsavel_id || undefined} onValueChange={(v) => setTarefa((t) => ({ ...t, responsavel_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{equipe.map((m) => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="tp">Prazo *</Label>
                <Input id="tp" type="date" value={tarefa.prazo} onChange={(e) => setTarefa((t) => ({ ...t, prazo: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTarefa((t) => ({ ...t, aberto: false }))}>Cancelar</Button>
              <Button onClick={criarTarefa} disabled={tarefa.salvando}>
                {tarefa.salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Criar tarefa
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
  );
}

function Campo({ rotulo, valor, destaque, className }: { rotulo: string; valor: string; destaque?: boolean; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("whitespace-pre-wrap", destaque && "font-medium")}>{valor || "—"}</dd>
    </div>
  );
}
