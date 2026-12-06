import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";
import { AlertTriangle, ChevronLeft, ChevronRight, Columns3, FolderKanban, List, Loader2, Plus, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEquipeInterna } from "@/pages/controladoria/equipe";
import { CasoFormDialog } from "@/components/casos/CasoFormDialog";
import { CasoDetalheSheet } from "@/components/casos/CasoDetalheSheet";
import { CasosTabela } from "@/components/casos/CasosTabela";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  CASO_SELECT, CasoJuridico, DIAS_SEM_ATUALIZACAO, ETAPAS, ETAPAS_FINAIS, ETAPAS_KANBAN, MOTIVOS, ORIGENS_PENDENCIA,
  alertasDoCaso, db, hojeISO, mensagemErro, migracaoPendente, rotuloEtapa,
} from "@/lib/casos";

const TODOS = "__todos__";
const POR_PAGINA = 50;

type Atalho = "todos" | "meus" | "vencidos" | "sem_atualizacao" | "risco" | "prontos";

export default function PreProcessual() {
  const { user, isGestor, hasPermission } = useAuth();
  const { equipe } = useEquipeInterna();
  const nomeResp = useCallback((id: string | null) => equipe.find((m) => m.id === id)?.nome ?? "—", [equipe]);
  const podeCriar = isGestor || hasPermission("clientes", "criar") || hasPermission("controladoria", "criar");
  const [params, setParams] = useSearchParams();

  const [visao, setVisao] = useState<"lista" | "kanban">((localStorage.getItem("preproc_visao") as "lista" | "kanban") ?? "lista");
  const [atalho, setAtalho] = useState<Atalho>((params.get("filtro") as Atalho) ?? "todos");
  const [etapa, setEtapa] = useState(TODOS);
  const [responsavel, setResponsavel] = useState(TODOS);
  const [motivo, setMotivo] = useState(TODOS);
  const [origem, setOrigem] = useState(TODOS);
  const [incluirFinalizados, setIncluirFinalizados] = useState(false);
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [pagina, setPagina] = useState(0);

  const [casos, setCasos] = useState<CasoJuridico[]>([]);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erroMigracao, setErroMigracao] = useState(false);
  const [novo, setNovo] = useState(false);
  const casoAberto = params.get("caso");
  const abrirCaso = (id: string | null) => {
    const p = new URLSearchParams(params);
    if (id) p.set("caso", id); else p.delete("caso");
    setParams(p, { replace: true });
  };

  useEffect(() => { localStorage.setItem("preproc_visao", visao); }, [visao]);
  useEffect(() => { const h = setTimeout(() => setBuscaAplicada(busca.trim()), 300); return () => clearTimeout(h); }, [busca]);
  useEffect(() => { setPagina(0); }, [atalho, etapa, responsavel, motivo, origem, incluirFinalizados, buscaAplicada, visao]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const hoje = hojeISO();
    let q = db.from("casos_juridicos").select(CASO_SELECT, { count: "exact" });
    if (etapa !== TODOS) q = q.eq("etapa", etapa);
    else if (!incluirFinalizados || visao === "kanban") q = q.not("etapa", "in", `(${ETAPAS_FINAIS.join(",")})`);
    if (responsavel !== TODOS) q = q.eq("responsavel_id", responsavel);
    if (motivo !== TODOS) q = q.eq("motivo_pendencia", motivo);
    if (origem !== TODOS) q = q.eq("pendencia_origem", origem);
    if (atalho === "meus" && user) q = q.eq("responsavel_id", user.id);
    if (atalho === "vencidos") q = q.lt("data_acompanhamento", hoje);
    if (atalho === "risco") q = q.eq("risco_juridico", true);
    if (atalho === "prontos") q = q.eq("etapa", "pronto_protocolo");
    if (atalho === "sem_atualizacao") q = q.lt("atualizado_em", new Date(Date.now() - DIAS_SEM_ATUALIZACAO * 86_400_000).toISOString());
    if (buscaAplicada) {
      const t = buscaAplicada.replace(/[%,()]/g, " ");
      q = q.or(`titulo.ilike.%${t}%,tipo_acao.ilike.%${t}%,proxima_providencia.ilike.%${t}%`);
    }
    q = q.order("data_acompanhamento", { ascending: true, nullsFirst: false }).order("criado_em", { ascending: true });
    q = visao === "kanban" ? q.limit(500) : q.range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1);
    const { data, count, error } = await q;
    if (error) {
      setErroMigracao(migracaoPendente(error));
      if (!migracaoPendente(error)) toast.error(mensagemErro(error));
      setCasos([]); setTotal(0);
    } else {
      setErroMigracao(false);
      setCasos((data ?? []) as unknown as CasoJuridico[]);
      setTotal(count ?? 0);
    }
    setCarregando(false);
  }, [etapa, incluirFinalizados, visao, responsavel, motivo, origem, atalho, user, buscaAplicada, pagina]);

  useEffect(() => { carregar(); }, [carregar]);

  const porEtapa = useMemo(() => {
    const m = new Map<string, CasoJuridico[]>();
    ETAPAS_KANBAN.forEach((e) => m.set(e, []));
    casos.forEach((c) => m.get(c.etapa)?.push(c));
    return m;
  }, [casos]);

  const atalhos: { v: Atalho; l: string }[] = [
    { v: "todos", l: "Todos" },
    { v: "meus", l: "Meus casos" },
    { v: "vencidos", l: "Acompanhamento vencido" },
    { v: "sem_atualizacao", l: `Parados +${DIAS_SEM_ATUALIZACAO} dias` },
    { v: "risco", l: "Com risco jurídico" },
    { v: "prontos", l: "Prontos para protocolo" },
  ];

  return (
    <div>
      <PageHeader title="Central pré-processual" description="Casos contratados que ainda não foram protocolados. Nenhum caso fica sem responsável, próxima providência e data de acompanhamento.">
        {podeCriar && <Button onClick={() => setNovo(true)}><Plus className="w-4 h-4 mr-1" /> Novo caso</Button>}
      </PageHeader>

      {erroMigracao ? (
        <Card className="p-6">
          <EmptyState icon={AlertTriangle} title="Módulo aguardando ativação no banco"
            description="A estrutura da Central Pré-processual ainda não foi aplicada ao Supabase. Peça à gestora para aplicar a migration indicada em docs/DEPLOYMENT.md." />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-4">
            {atalhos.map((a) => (
              <Button key={a.v} size="sm" variant={atalho === a.v ? "default" : "outline"} onClick={() => setAtalho(a.v)}>{a.l}</Button>
            ))}
          </div>

          <Card className="p-4 mb-4">
            <div className="grid gap-3 md:grid-cols-6">
              <div className="relative md:col-span-2">
                <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                <Input className="pl-9" placeholder="Buscar por caso, tipo ou providência" value={busca} onChange={(e) => setBusca(e.target.value)} />
              </div>
              <Select value={etapa} onValueChange={setEtapa}>
                <SelectTrigger aria-label="Etapa"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas as etapas</SelectItem>
                  {ETAPAS.map((e) => <SelectItem key={e.v} value={e.v}>{e.l}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={responsavel} onValueChange={setResponsavel}>
                <SelectTrigger aria-label="Responsável"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas as responsáveis</SelectItem>
                  {equipe.map((m) => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={motivo} onValueChange={setMotivo}>
                <SelectTrigger aria-label="Motivo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos os motivos</SelectItem>
                  {MOTIVOS.map((m) => <SelectItem key={m.v} value={m.v}>{m.l}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={origem} onValueChange={setOrigem}>
                <SelectTrigger aria-label="Depende de"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Depende de qualquer um</SelectItem>
                  {ORIGENS_PENDENCIA.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" checked={incluirFinalizados} onChange={(e) => setIncluirFinalizados(e.target.checked)} disabled={visao === "kanban"} />
                Incluir protocolados e encerrados
              </label>
              <ToggleGroup type="single" value={visao} onValueChange={(v) => v && setVisao(v as "lista" | "kanban")}>
                <ToggleGroupItem value="lista" aria-label="Lista"><List className="w-4 h-4 mr-1" /> Lista</ToggleGroupItem>
                <ToggleGroupItem value="kanban" aria-label="Kanban"><Columns3 className="w-4 h-4 mr-1" /> Kanban</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </Card>

          {carregando ? (
            <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : casos.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={FolderKanban} title="Nenhum caso encontrado"
                description={atalho === "todos" ? "Registre os casos contratados que ainda não foram encaminhados." : "Nenhum caso corresponde a este filtro."}
                actions={podeCriar && atalho === "todos" ? [{ label: "Registrar caso", onClick: () => setNovo(true) }] : undefined} />
            </Card>
          ) : visao === "lista" ? (
            <Card>
              <CasosTabela casos={casos} nomeResponsavel={nomeResp} onAbrir={abrirCaso} />
              <div className="flex items-center justify-between p-3 text-sm text-muted-foreground">
                <span>{total} caso(s)</span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior"><ChevronLeft className="w-4 h-4" /></Button>
                  <span>Página {pagina + 1} de {Math.max(1, Math.ceil(total / POR_PAGINA))}</span>
                  <Button size="sm" variant="outline" disabled={(pagina + 1) * POR_PAGINA >= total} onClick={() => setPagina((p) => p + 1)} aria-label="Próxima página"><ChevronRight className="w-4 h-4" /></Button>
                </div>
              </div>
            </Card>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-4">
              {ETAPAS_KANBAN.map((e) => {
                const lista = porEtapa.get(e) ?? [];
                return (
                  <div key={e} className="min-w-[260px] w-[260px] shrink-0 rounded-lg bg-muted/40 p-2">
                    <div className="flex items-center justify-between px-1 pb-2">
                      <h3 className="text-sm font-semibold">{rotuloEtapa(e)}</h3>
                      <Badge variant="secondary">{lista.length}</Badge>
                    </div>
                    <div className="space-y-2">
                      {lista.map((c) => {
                        const alertas = alertasDoCaso(c);
                        const vencido = alertas.includes("acompanhamento_vencido") || alertas.includes("prazo_interno_vencido");
                        return (
                          <button key={c.id} type="button" onClick={() => abrirCaso(c.id)}
                            className={cn("w-full text-left rounded-md border bg-card p-3 text-sm shadow-sm hover:border-primary",
                              vencido && "border-destructive/60")}>
                            <p className="font-medium leading-snug">{c.clientes?.nome ?? "—"}</p>
                            <p className="text-xs text-muted-foreground">{c.titulo}</p>
                            <p className="mt-2 text-xs line-clamp-2">{c.proxima_providencia}</p>
                            <div className="mt-2 flex items-center justify-between text-xs">
                              <span className={cn(vencido && "text-destructive font-semibold")}>{formatDate(c.data_acompanhamento)}</span>
                              <span className="text-muted-foreground truncate max-w-[110px]">{nomeResp(c.responsavel_id)}</span>
                            </div>
                            {c.risco_juridico && <Badge variant="destructive" className="mt-2 text-[10px] px-1.5 py-0">Risco jurídico</Badge>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <CasoFormDialog open={novo} onOpenChange={setNovo} onSalvo={(id) => { carregar(); abrirCaso(id); }} />
      <CasoDetalheSheet casoId={casoAberto} onOpenChange={(v) => !v && abrirCaso(null)} onAlterado={carregar} />
    </div>
  );
}
