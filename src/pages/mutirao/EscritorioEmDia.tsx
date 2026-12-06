import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/EmptyState";
import { ContratosSemEncaminhamentoDialog } from "@/components/casos/ContratosSemEncaminhamentoDialog";
import { toast } from "sonner";
import { AlertTriangle, ChevronLeft, ChevronRight, ExternalLink, Loader2, RefreshCw, Search, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEquipeInterna } from "@/pages/controladoria/equipe";
import { formatCpfCnpj } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  IndicadoresMutirao, SITUACOES_MUTIRAO, SituacaoMutirao, db, mensagemErro, migracaoPendente, percentual,
  situacaoExigeObservacao, situacaoInfo,
} from "@/lib/casos";

const TODOS = "__todos__";
const SEM = "__sem__";
const POR_PAGINA = 50;

interface Linha {
  cliente_id: string;
  nome: string;
  cpf_cnpj: string | null;
  situacao: SituacaoMutirao;
  conferente_id: string | null;
  lote: string | null;
  observacao: string | null;
  atualizado_em: string | null;
}

export default function EscritorioEmDia() {
  const { user, isGestor, hasPermission } = useAuth();
  const { equipe } = useEquipeInterna();
  const nome = useCallback((id: string | null) => equipe.find((m) => m.id === id)?.nome ?? "—", [equipe]);
  const podeConferir = isGestor || hasPermission("clientes", "editar");

  const [ind, setInd] = useState<IndicadoresMutirao | null>(null);
  const [erroMigracao, setErroMigracao] = useState(false);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [pagina, setPagina] = useState(0);
  const [situacao, setSituacao] = useState(TODOS);
  const [conferente, setConferente] = useState(isGestor ? TODOS : (user?.id ?? TODOS));
  const [lote, setLote] = useState("");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [distribuir, setDistribuir] = useState({ aberto: false, conferente: "", lote: "", salvando: false });
  const [contratosAberto, setContratosAberto] = useState(false);
  const [obs, setObs] = useState<{ linha: Linha; situacao: SituacaoMutirao; texto: string } | null>(null);

  useEffect(() => { const h = setTimeout(() => setBuscaAplicada(busca.trim()), 300); return () => clearTimeout(h); }, [busca]);
  useEffect(() => { setPagina(0); setSelecionados(new Set()); }, [situacao, conferente, lote, buscaAplicada]);

  const carregarIndicadores = useCallback(async () => {
    const { data, error } = await db.rpc("mutirao_indicadores");
    if (error) { setErroMigracao(migracaoPendente(error)); if (!migracaoPendente(error)) toast.error(mensagemErro(error)); return; }
    setErroMigracao(false);
    setInd(data as IndicadoresMutirao);
  }, []);

  const carregarLinhas = useCallback(async () => {
    setCarregando(true);
    let q = db.from("mutirao_clientes")
      .select("cliente_id, nome, cpf_cnpj, situacao, conferente_id, lote, observacao, atualizado_em", { count: "exact" })
      .eq("ativo", true);
    if (situacao !== TODOS) q = q.eq("situacao", situacao);
    if (conferente === SEM) q = q.is("conferente_id", null);
    else if (conferente !== TODOS) q = q.eq("conferente_id", conferente);
    if (lote.trim()) q = q.ilike("lote", `%${lote.trim()}%`);
    if (buscaAplicada) {
      const dig = buscaAplicada.replace(/\D/g, "");
      q = dig.length >= 3 && /^[\d.\-/\s]+$/.test(buscaAplicada) ? q.ilike("cpf_cnpj", `%${dig}%`) : q.ilike("nome", `%${buscaAplicada}%`);
    }
    const { data, count, error } = await q.order("nome").range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1);
    if (error) {
      if (migracaoPendente(error)) setErroMigracao(true); else toast.error(mensagemErro(error));
      setLinhas([]); setTotal(0);
    } else {
      setLinhas((data ?? []) as Linha[]); setTotal(count ?? 0);
    }
    setCarregando(false);
  }, [situacao, conferente, lote, buscaAplicada, pagina]);

  useEffect(() => { carregarIndicadores(); }, [carregarIndicadores]);
  useEffect(() => { carregarLinhas(); }, [carregarLinhas]);
  const recarregar = () => { carregarIndicadores(); carregarLinhas(); };

  async function definir(l: Linha, s: SituacaoMutirao, texto?: string) {
    if (situacaoExigeObservacao(s) && !texto?.trim()) { setObs({ linha: l, situacao: s, texto: l.observacao ?? "" }); return; }
    const { error } = await db.rpc("mutirao_definir_situacao", { _cliente_id: l.cliente_id, _situacao: s, _observacao: texto ?? null });
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success(`${l.nome}: ${situacaoInfo(s).l}`);
    setObs(null);
    recarregar();
  }

  async function confirmarDistribuicao() {
    if (!distribuir.conferente) { toast.error("Escolha a colaboradora."); return; }
    setDistribuir((d) => ({ ...d, salvando: true }));
    const { data, error } = await db.rpc("mutirao_distribuir_lote", {
      _cliente_ids: Array.from(selecionados), _conferente_id: distribuir.conferente, _lote: distribuir.lote || null,
    });
    setDistribuir((d) => ({ ...d, salvando: false }));
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success(`${data} cadastro(s) distribuído(s) para ${nome(distribuir.conferente)}.`);
    setDistribuir({ aberto: false, conferente: "", lote: "", salvando: false });
    setSelecionados(new Set());
    recarregar();
  }

  const todosPagina = linhas.length > 0 && linhas.every((l) => selecionados.has(l.cliente_id));
  const meuProgresso = useMemo(() => ind?.por_conferente.find((p) => p.conferente_id === user?.id), [ind, user]);

  if (erroMigracao) {
    return (
      <div>
        <PageHeader title="Operação Escritório em Dia" />
        <Card className="p-6">
          <EmptyState icon={AlertTriangle} title="Módulo aguardando ativação no banco"
            description="A estrutura do mutirão ainda não foi aplicada ao Supabase. Peça à gestora para aplicar a migration indicada em docs/DEPLOYMENT.md." />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Operação Escritório em Dia" description="Mutirão de regularização da carteira. Um cadastro só conta como regularizado quando alguém o marca explicitamente — abrir ou visualizar não altera nada.">
        <Button variant="outline" onClick={recarregar}><RefreshCw className="w-4 h-4 mr-1" /> Atualizar</Button>
      </PageHeader>

      {ind && (
        <>
          <Card className="p-5 mb-4">
            <div className="flex flex-wrap items-end justify-between gap-2 mb-2">
              <div>
                <p className="text-sm text-muted-foreground">Regularização geral</p>
                <p className="text-3xl font-display">{ind.percentual_regularizacao}%</p>
              </div>
              <p className="text-sm text-muted-foreground">{ind.regularizado} de {ind.total_clientes} cadastros regularizados</p>
            </div>
            <Progress value={ind.percentual_regularizacao} className="h-2" />
            {meuProgresso && (
              <p className="mt-3 text-sm">
                Meu lote: <strong>{meuProgresso.regularizados}</strong> de {meuProgresso.total} regularizados
                ({percentual(meuProgresso.regularizados, meuProgresso.total)}%) · {meuProgresso.com_pendencia} com pendência
              </p>
            )}
          </Card>

          <div className="grid gap-3 grid-cols-2 md:grid-cols-4 lg:grid-cols-6 mb-4">
            <Kpi rotulo="Clientes cadastrados" valor={ind.total_clientes} />
            <Kpi rotulo="Conferidos (regularizados)" valor={ind.regularizado} />
            <Kpi rotulo="Aguardando conferência" valor={ind.nao_conferido} />
            <Kpi rotulo="Em conferência" valor={ind.em_conferencia} />
            <Kpi rotulo="Com pendência" valor={ind.pendencia} alerta={ind.pendencia > 0} />
            <Kpi rotulo="Aguardando gestora" valor={ind.aguardando_gestora} alerta={ind.aguardando_gestora > 0} />
            <Kpi rotulo="Contratos identificados" valor={ind.contratos_identificados} />
            <Kpi rotulo="Contratos sem encaminhamento" valor={ind.contratos_sem_encaminhamento} alerta={ind.contratos_sem_encaminhamento > 0} onClick={() => setContratosAberto(true)} />
            <Kpi rotulo="Casos c/ documentação pendente" valor={ind.casos_documentacao_pendente} to="/pre-processual" />
            <Kpi rotulo="Casos sem atualização (+7d)" valor={ind.casos_sem_atualizacao} to="/pre-processual?filtro=sem_atualizacao" alerta={ind.casos_sem_atualizacao > 0} />
            <Kpi rotulo="Casos com risco jurídico" valor={ind.casos_risco} to="/pre-processual?filtro=risco" alerta={ind.casos_risco > 0} />
            <Kpi rotulo="Prontos para protocolo" valor={ind.casos_prontos_protocolo} to="/pre-processual?filtro=prontos" />
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Casos sem responsável: {ind.casos_sem_responsavel} (o sistema impede novos casos sem responsável) ·
            Acompanhamentos vencidos: {ind.casos_acompanhamento_vencido} · Cadastros sem conferente: {ind.sem_conferente} ·
            Critérios de cálculo em docs/DATABASE.md.
          </p>

          {ind.por_conferente.length > 0 && (
            <Card className="p-4 mb-4">
              <h2 className="font-semibold mb-3">Progresso por colaboradora</h2>
              <div className="space-y-3">
                {ind.por_conferente.map((p) => (
                  <div key={p.conferente_id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{nome(p.conferente_id)}</span>
                      <span className="text-muted-foreground">{p.regularizados}/{p.total} · {p.com_pendencia} pendência(s)</span>
                    </div>
                    <Progress value={percentual(p.regularizados, p.total)} className="h-1.5" />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      <Card className="p-4 mb-3">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input className="pl-9" placeholder="Nome ou CPF/CNPJ" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <Select value={situacao} onValueChange={setSituacao}>
            <SelectTrigger aria-label="Situação"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todas as situações</SelectItem>
              {SITUACOES_MUTIRAO.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={conferente} onValueChange={setConferente}>
            <SelectTrigger aria-label="Conferente"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todas as conferentes</SelectItem>
              <SelectItem value={SEM}>Sem conferente (não distribuídos)</SelectItem>
              {equipe.map((m) => <SelectItem key={m.id} value={m.id}>{m.id === user?.id ? `${m.nome} (eu)` : m.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input placeholder="Filtrar por lote" value={lote} onChange={(e) => setLote(e.target.value)} />
        </div>
        {isGestor && (
          <div className="flex items-center gap-3 mt-3">
            <span className="text-sm text-muted-foreground">{selecionados.size} selecionado(s)</span>
            <Button size="sm" disabled={selecionados.size === 0} onClick={() => setDistribuir((d) => ({ ...d, aberto: true }))}>
              <Users className="w-4 h-4 mr-1" /> Distribuir lote
            </Button>
          </div>
        )}
      </Card>

      <Card>
        {carregando ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : linhas.length === 0 ? (
          <EmptyState icon={Users} title="Nenhum cadastro neste filtro" size="sm" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {isGestor && (
                    <TableHead className="w-8">
                      <Checkbox aria-label="Selecionar página" checked={todosPagina}
                        onCheckedChange={(v) => setSelecionados((s) => {
                          const n = new Set(s);
                          linhas.forEach((l) => (v ? n.add(l.cliente_id) : n.delete(l.cliente_id)));
                          return n;
                        })} />
                    </TableHead>
                  )}
                  <TableHead>Cliente</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Conferente / lote</TableHead>
                  <TableHead>Observação</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l) => {
                  const info = situacaoInfo(l.situacao);
                  return (
                    <TableRow key={l.cliente_id}>
                      {isGestor && (
                        <TableCell>
                          <Checkbox aria-label={`Selecionar ${l.nome}`} checked={selecionados.has(l.cliente_id)}
                            onCheckedChange={(v) => setSelecionados((s) => { const n = new Set(s); if (v) n.add(l.cliente_id); else n.delete(l.cliente_id); return n; })} />
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="font-medium">{l.nome}</div>
                        <div className="text-xs text-muted-foreground">{l.cpf_cnpj ? formatCpfCnpj(l.cpf_cnpj) : "Sem CPF/CNPJ"}</div>
                      </TableCell>
                      <TableCell><span className={cn("rounded px-2 py-0.5 text-xs font-medium", info.cls)}>{info.l}</span></TableCell>
                      <TableCell className="text-sm">
                        {nome(l.conferente_id)}
                        {l.lote && <Badge variant="outline" className="ml-2">{l.lote}</Badge>}
                      </TableCell>
                      <TableCell className="text-sm max-w-[240px]">{l.observacao ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end flex-wrap gap-1">
                          <Button size="sm" variant="ghost" asChild>
                            <Link to={`/clientes/${l.cliente_id}`} target="_blank" aria-label="Abrir ficha"><ExternalLink className="w-4 h-4" /></Link>
                          </Button>
                          {podeConferir && l.situacao === "nao_conferido" && (
                            <Button size="sm" variant="outline" onClick={() => definir(l, "em_conferencia")}>Iniciar</Button>
                          )}
                          {podeConferir && l.situacao !== "regularizado" && (
                            <Button size="sm" variant="outline" onClick={() => definir(l, "regularizado")}>Regularizado</Button>
                          )}
                          {podeConferir && (
                            <Select value="" onValueChange={(v) => definir(l, v as SituacaoMutirao)}>
                              <SelectTrigger className="h-8 w-[120px]" aria-label="Outra situação"><SelectValue placeholder="Outra…" /></SelectTrigger>
                              <SelectContent>
                                {SITUACOES_MUTIRAO.filter((s) => s.v !== l.situacao).map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="flex items-center justify-between p-3 text-sm text-muted-foreground">
          <span>{total} cadastro(s)</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior"><ChevronLeft className="w-4 h-4" /></Button>
            <span>Página {pagina + 1} de {Math.max(1, Math.ceil(total / POR_PAGINA))}</span>
            <Button size="sm" variant="outline" disabled={(pagina + 1) * POR_PAGINA >= total} onClick={() => setPagina((p) => p + 1)} aria-label="Próxima página"><ChevronRight className="w-4 h-4" /></Button>
          </div>
        </div>
      </Card>

      <ContratosSemEncaminhamentoDialog open={contratosAberto} onOpenChange={setContratosAberto} onAlterado={carregarIndicadores} />

      <Dialog open={!!obs} onOpenChange={(v) => !v && setObs(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{obs && situacaoInfo(obs.situacao).l}</DialogTitle>
            <DialogDescription>Descreva o que precisa ser resolvido em {obs?.linha.nome}.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} value={obs?.texto ?? ""} onChange={(e) => setObs((o) => (o ? { ...o, texto: e.target.value } : o))} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setObs(null)}>Cancelar</Button>
            <Button disabled={!obs?.texto.trim()} onClick={() => obs && definir(obs.linha, obs.situacao, obs.texto)}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={distribuir.aberto} onOpenChange={(v) => setDistribuir((d) => ({ ...d, aberto: v }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Distribuir lote de conferência</DialogTitle>
            <DialogDescription>{selecionados.size} cadastro(s) selecionado(s). A situação atual de cada cadastro é preservada.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Colaboradora *</Label>
              <Select value={distribuir.conferente || undefined} onValueChange={(v) => setDistribuir((d) => ({ ...d, conferente: v }))}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{equipe.map((m) => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="lote">Nome do lote</Label>
              <Input id="lote" placeholder="Ex.: Lote 1 — A a C" value={distribuir.lote} onChange={(e) => setDistribuir((d) => ({ ...d, lote: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDistribuir((d) => ({ ...d, aberto: false }))}>Cancelar</Button>
            <Button onClick={confirmarDistribuicao} disabled={distribuir.salvando}>
              {distribuir.salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Distribuir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Kpi({ rotulo, valor, to, alerta, onClick }: { rotulo: string; valor: number; to?: string; alerta?: boolean; onClick?: () => void }) {
  const corpo = (
    <Card className={cn("p-3 h-full text-left", (to || onClick) && "hover:border-primary transition-colors", alerta && "border-warning/60")}>
      <p className="text-xs text-muted-foreground leading-tight">{rotulo}</p>
      <p className={cn("text-2xl font-semibold mt-1", alerta && "text-warning")}>{valor}</p>
    </Card>
  );
  if (onClick) return <button type="button" onClick={onClick} className="block w-full">{corpo}</button>;
  return to ? <Link to={to}>{corpo}</Link> : corpo;
}
