import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Plus, Search, Eye, Pencil, Trash2, Cake, MessageCircle, Loader2,
  ArrowUpDown, ArrowUp, ArrowDown, Users, ListChecks, AlertTriangle,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowDownAZ, KeyRound, MapPin, Merge, Sparkles, ClipboardList, Briefcase, ClipboardCheck,
} from "lucide-react";
import AtivacaoPortalLoteDialog from "./AtivacaoPortalLoteDialog";
import CadastrosPendentesDialog from "./CadastrosPendentesDialog";
import { formatCpfCnpj, formatPhone, parseDataLocal } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { faltasNoCadastro } from "@/lib/cadastro-incompleto";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { STATUS_CLASS, STATUS_OPTS, iniciais, whatsappLink } from "./types";

interface Cliente {
  id: string;
  nome: string;
  cpf_cnpj: string | null;
  email: string | null;
  telefones: string[] | null;
  whatsapp: string | null;
  ativo: boolean;
  status: string | null;
  origem: string | null;
  nascimento: string | null;
  criado_em: string;
  advogado_responsavel_id: string | null;
  estado: string | null;
}

type SortKey = "nome" | "cpf_cnpj" | "processos" | "tarefas" | "status" | "criado_em" | "nascimento";
type SortDir = "asc" | "desc";

type SortPreset =
  | "nome_asc"
  | "nome_desc"
  | "criado_desc"
  | "criado_asc"
  | "processos_desc"
  | "tarefas_desc"
  | "status_asc"
  | "aniversario_asc";

const SORT_PRESETS: { v: SortPreset; l: string; key: SortKey; dir: SortDir }[] = [
  { v: "nome_asc", l: "Nome (A → Z)", key: "nome", dir: "asc" },
  { v: "nome_desc", l: "Nome (Z → A)", key: "nome", dir: "desc" },
  { v: "criado_desc", l: "Cadastro mais recente", key: "criado_em", dir: "desc" },
  { v: "criado_asc", l: "Cadastro mais antigo", key: "criado_em", dir: "asc" },
  { v: "status_asc", l: "Status (A → Z)", key: "status", dir: "asc" },
  { v: "aniversario_asc", l: "Próximo aniversário", key: "nascimento", dir: "asc" },
];

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Dias até o próximo aniversário (0 = hoje, vai até 365)
const diasAteAniversario = (nascimento: string | null): number => {
  if (!nascimento) return 9999;
  const n = parseDataLocal(nascimento);
  if (isNaN(n.getTime())) return 9999;
  const hoje = new Date();
  const proximo = new Date(hoje.getFullYear(), n.getMonth(), n.getDate());
  if (proximo < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) {
    proximo.setFullYear(hoje.getFullYear() + 1);
  }
  return Math.floor((proximo.getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / 86400000);
};

export default function ClientesList() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ufFiltro = (searchParams.get("uf") || "").trim().toUpperCase();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [contagemProcessos, setContagemProcessos] = useState<Record<string, number>>({});
  const [tarefasPorCliente, setTarefasPorCliente] = useState<Record<string, { abertas: number; atrasadas: number }>>({});
  const [search, setSearch] = useState("");
  const [statusFiltro, setStatusFiltro] = useState<string>("ativo");
  const [soIncompletos, setSoIncompletos] = useState(false);
  const [soSemProcesso, setSoSemProcesso] = useState(false);
  const [clientesComProcesso, setClientesComProcesso] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingResumo, setLoadingResumo] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  // O que está ligado ao cliente antes de excluir: peças e documentos são apagados junto.
  const [vinculos, setVinculos] = useState<{ processos: number; pecas: number; documentos: number } | null>(null);
  useEffect(() => {
    setVinculos(null);
    if (!deleteId) return;
    let ativo = true;
    (async () => {
      const contar = async (tabela: "processos" | "doc_pecas" | "documentos") => {
        const { count } = await supabase.from(tabela).select("id", { count: "exact", head: true }).eq("cliente_id", deleteId);
        return count ?? 0;
      };
      const [processos, pecas, documentos] = await Promise.all([contar("processos"), contar("doc_pecas"), contar("documentos")]);
      if (ativo) setVinculos({ processos, pecas, documentos });
    })();
    return () => { ativo = false; };
  }, [deleteId]);
  const temVinculos = !!vinculos && vinculos.processos + vinculos.pecas + vinculos.documentos > 0;
  const [sortKey, setSortKey] = useState<SortKey>("nome");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [pageSize, setPageSize] = useState<number>(20);
  const [page, setPage] = useState<number>(1);
  const [ativacaoLoteOpen, setAtivacaoLoteOpen] = useState(false);
  const [diagnosticoOpen, setDiagnosticoOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("clientes")
      .select("id, nome, cpf_cnpj, email, telefones, whatsapp, ativo, status, origem, nascimento, criado_em, advogado_responsavel_id, estado")
      .order("nome");
    if (error) toast.error("Erro ao carregar clientes");
    const list = (data ?? []) as Cliente[];
    setClientes(list);

    // Quem já tem processo ligado, para o filtro "Sem processo".
    const { data: procs } = await supabase.from("processos").select("cliente_id");
    setClientesComProcesso(new Set((procs ?? []).map((p: { cliente_id: string | null }) => p.cliente_id).filter(Boolean) as string[]));

    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async () => {
    if (!deleteId) return;
    const { error } = await supabase.from("clientes").delete().eq("id", deleteId);
    if (error) toast.error("Erro ao excluir", { description: error.message });
    else { toast.success("Cliente excluído"); load(); }
    setDeleteId(null);
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "criado_em" || key === "processos" ? "desc" : "asc");
    }
  };

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    const qDigits = search.replace(/\D/g, "");
    const list = clientes.filter((c) => {
      const status = c.status ?? (c.ativo ? "ativo" : "inativo");
      if (statusFiltro !== "todos" && status !== statusFiltro) return false;
      if (ufFiltro === "SEM_UF" && (c.estado || "").trim()) return false;
      if (ufFiltro && ufFiltro !== "SEM_UF" && (c.estado || "").trim().toUpperCase() !== ufFiltro) return false;
      if (soIncompletos && faltasNoCadastro(c).length === 0) return false;
      if (soSemProcesso && clientesComProcesso?.has(c.id)) return false;
      if (!q) return true;
      const matchTexto =
        normalize(c.nome).includes(q) ||
        normalize(c.email ?? "").includes(q);
      const matchDigits = qDigits.length >= 3 && (
        (c.cpf_cnpj ?? "").includes(qDigits) ||
        (c.whatsapp ?? "").includes(qDigits) ||
        (c.telefones ?? []).some((t) => t.includes(qDigits))
      );
      return matchTexto || matchDigits;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    const sorted = [...list].sort((a, b) => {
      switch (sortKey) {
        case "nome":
          return a.nome.localeCompare(b.nome, "pt-BR") * dir;
        case "cpf_cnpj":
          return (a.cpf_cnpj ?? "").localeCompare(b.cpf_cnpj ?? "") * dir;
        case "processos":
          return ((contagemProcessos[a.id] ?? 0) - (contagemProcessos[b.id] ?? 0)) * dir;
        case "tarefas":
          return ((tarefasPorCliente[a.id]?.abertas ?? 0) - (tarefasPorCliente[b.id]?.abertas ?? 0)) * dir;
        case "status": {
          const sa = a.status ?? (a.ativo ? "ativo" : "inativo");
          const sb = b.status ?? (b.ativo ? "ativo" : "inativo");
          return sa.localeCompare(sb) * dir;
        }
        case "criado_em":
          return (new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime()) * dir;
        case "nascimento":
          return (diasAteAniversario(a.nascimento) - diasAteAniversario(b.nascimento)) * dir;
        default:
          return 0;
      }
    });
    return sorted;
  }, [clientes, search, statusFiltro, ufFiltro, soIncompletos, soSemProcesso, clientesComProcesso, sortKey, sortDir, contagemProcessos, tarefasPorCliente]);

  // Quantos clientes (no status escolhido) estão com o cadastro incompleto
  const totalIncompletos = useMemo(() => clientes.filter((c) => {
    const status = c.status ?? (c.ativo ? "ativo" : "inativo");
    if (statusFiltro !== "todos" && status !== statusFiltro) return false;
    return faltasNoCadastro(c).length > 0;
  }).length, [clientes, statusFiltro]);

  const totalSemProcesso = useMemo(() => {
    if (!clientesComProcesso) return 0;
    return clientes.filter((c) => {
      const status = c.status ?? (c.ativo ? "ativo" : "inativo");
      if (statusFiltro !== "todos" && status !== statusFiltro) return false;
      return !clientesComProcesso.has(c.id);
    }).length;
  }, [clientes, statusFiltro, clientesComProcesso]);

  // Reset para a página 1 sempre que filtros, busca, ordenação ou tamanho mudarem
  useEffect(() => {
    setPage(1);
  }, [search, statusFiltro, ufFiltro, soIncompletos, soSemProcesso, sortKey, sortDir, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, filtered.length);
  const paginated = filtered.slice(startIdx, endIdx);
  const paginaIds = paginated.map((cliente) => cliente.id).join(",");

  // Os indicadores operacionais são carregados somente para os registros
  // visíveis. Isso evita consultar todos os processos e todas as tarefas do
  // escritório a cada abertura da lista de clientes.
  useEffect(() => {
    const ids = paginaIds ? paginaIds.split(",") : [];
    if (!ids.length) {
      setContagemProcessos({});
      setTarefasPorCliente({});
      setLoadingResumo(false);
      return;
    }

    let cancelado = false;
    setLoadingResumo(true);

    (async () => {
      const hoje = new Date().toISOString().slice(0, 10);
      const [procsRes, tarefasRes] = await Promise.all([
        supabase.from("processos").select("cliente_id").in("cliente_id", ids),
        supabase
          .from("controladoria_itens")
          .select("cliente_id, status, data_vencimento")
          .in("cliente_id", ids)
          .in("status", ["pendente", "em_andamento", "aguardando"]),
      ]);

      if (cancelado) return;

      const counts: Record<string, number> = {};
      (procsRes.data ?? []).forEach((processo: any) => {
        if (processo.cliente_id) counts[processo.cliente_id] = (counts[processo.cliente_id] ?? 0) + 1;
      });

      const tcounts: Record<string, { abertas: number; atrasadas: number }> = {};
      (tarefasRes.data ?? []).forEach((tarefa: any) => {
        if (!tarefa.cliente_id) return;
        const atual = tcounts[tarefa.cliente_id] ?? { abertas: 0, atrasadas: 0 };
        atual.abertas += 1;
        const vencimento = (tarefa.data_vencimento ?? "").slice(0, 10);
        if (vencimento && vencimento < hoje) atual.atrasadas += 1;
        tcounts[tarefa.cliente_id] = atual;
      });

      setContagemProcessos(counts);
      setTarefasPorCliente(tcounts);
      setLoadingResumo(false);
    })();

    return () => {
      cancelado = true;
    };
  }, [paginaIds]);

  const SortHeader = ({ k, children, align }: { k: SortKey; children: React.ReactNode; align?: "right" }) => {
    const active = sortKey === k;
    const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider transition-colors",
          "text-muted-foreground hover:text-foreground",
          active && "text-foreground",
          align === "right" && "ml-auto",
        )}
      >
        {children}
        <Icon className={cn("w-3 h-3", active ? "opacity-100" : "opacity-40")} />
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description={`${filtered.length} de ${clientes.length} cliente${clientes.length !== 1 ? "s" : ""}`}
      >
        {hasPermission("clientes", "editar") && (
          <>
            <Button variant="outline" onClick={() => setDiagnosticoOpen(true)}>
              <Sparkles className="w-4 h-4 text-gold" /> Diagnóstico de cadastros
            </Button>
            <Button variant="outline" asChild>
              <Link to="/clientes/duplicados"><Merge className="w-4 h-4" /> Duplicados</Link>
            </Button>
            <Button variant="outline" onClick={() => setAtivacaoLoteOpen(true)}>
              <KeyRound className="w-4 h-4" /> Ativar portal em lote
            </Button>
          </>
        )}
        {hasPermission("clientes", "criar") && (
          <Button variant="gold" asChild>
            <Link to="/clientes/novo"><Plus className="w-4 h-4" /> Novo cliente</Link>
          </Button>
        )}
      </PageHeader>
      <AtivacaoPortalLoteDialog open={ativacaoLoteOpen} onClose={() => setAtivacaoLoteOpen(false)} />
      <CadastrosPendentesDialog open={diagnosticoOpen} onOpenChange={setDiagnosticoOpen} />

      {ufFiltro && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-primary/5 px-4 py-3 text-sm">
          <MapPin className="h-4 w-4 text-primary" />
          <span>
            {ufFiltro === "SEM_UF"
              ? <>Exibindo clientes <strong>sem UF cadastrada</strong>.</>
              : <>Exibindo clientes de <strong>{ufFiltro}</strong>.</>}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => {
              const proximos = new URLSearchParams(searchParams);
              proximos.delete("uf");
              setSearchParams(proximos);
            }}
          >
            Limpar filtro
          </Button>
        </div>
      )}

      <Card className="p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, CPF, telefone, WhatsApp ou e-mail..."
              className="pl-9 h-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFiltro} onValueChange={setStatusFiltro}>
            <SelectTrigger className="sm:w-44 h-10" title="Filtrar por status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              {STATUS_OPTS.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select
            value={SORT_PRESETS.find((p) => p.key === sortKey && p.dir === sortDir)?.v ?? "nome_asc"}
            onValueChange={(v) => {
              const preset = SORT_PRESETS.find((p) => p.v === v);
              if (preset) {
                setSortKey(preset.key);
                setSortDir(preset.dir);
              }
            }}
          >
            <SelectTrigger className="sm:w-56 h-10" title="Ordenar lista">
              <div className="flex items-center gap-2 min-w-0">
                <ArrowDownAZ className="w-4 h-4 text-muted-foreground shrink-0" />
                <SelectValue placeholder="Ordenar por..." />
              </div>
            </SelectTrigger>
            <SelectContent>
              {SORT_PRESETS.map((p) => (
                <SelectItem key={p.v} value={p.v}>{p.l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!loading && (totalIncompletos > 0 || soIncompletos || totalSemProcesso > 0 || soSemProcesso) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={soIncompletos ? "default" : "outline"}
              className="h-8 gap-1.5"
              aria-pressed={soIncompletos}
              onClick={() => setSoIncompletos((v) => !v)}
              title="Clientes sem CPF/CNPJ, sem telefone ou sem data de nascimento"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              {soIncompletos ? "Mostrando só cadastros incompletos" : "Ver cadastros incompletos"}
              <Badge variant="secondary" className="ml-1 font-mono tabular-nums">{totalIncompletos}</Badge>
            </Button>
            {clientesComProcesso && (
              <Button
                type="button"
                size="sm"
                variant={soSemProcesso ? "default" : "outline"}
                className="h-8 gap-1.5"
                aria-pressed={soSemProcesso}
                onClick={() => setSoSemProcesso((v) => !v)}
                title="Clientes que ainda não têm nenhum processo ligado"
              >
                <Briefcase className="w-3.5 h-3.5" />
                {soSemProcesso ? "Mostrando só clientes sem processo" : "Ver clientes sem processo"}
                <Badge variant="secondary" className="ml-1 font-mono tabular-nums">{totalSemProcesso}</Badge>
              </Button>
            )}
            {hasPermission("clientes", "editar") && totalIncompletos > 0 && (
              <Button type="button" size="sm" variant="gold" className="h-8 gap-1.5" asChild>
                <Link to="/clientes/completar">
                  <ClipboardCheck className="w-3.5 h-3.5" /> Completar cadastros
                </Link>
              </Button>
            )}
          </div>
        )}
      </Card>

      <Card className="overflow-hidden shadow-sm">
        <div className="md:hidden divide-y">
          {loading ? (
            <div className="py-16 text-center">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Users className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">Nenhum cliente encontrado</p>
            </div>
          ) : paginated.map((c) => {
            const status = c.status ?? (c.ativo ? "ativo" : "inativo");
            const statusLabel = STATUS_OPTS.find((s) => s.v === status)?.l ?? status;
            const fone = c.whatsapp || c.telefones?.[0];
            const wpp = whatsappLink(fone);
            const numProcs = contagemProcessos[c.id] ?? 0;
            const t = tarefasPorCliente[c.id];
            const faltas = faltasNoCadastro(c);
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                className="flex items-start gap-3 px-4 py-3 active:bg-muted/40"
                onClick={() => navigate(`/clientes/${c.id}`)}
                onKeyDown={(e) => { if (e.key === "Enter") navigate(`/clientes/${c.id}`); }}
              >
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-navy to-navy/80 flex items-center justify-center shrink-0">
                  <span className="text-xs font-display font-semibold text-white">{iniciais(c.nome)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium leading-snug break-words">{c.nome}</span>
                    <Badge variant="outline" className={cn("shrink-0 text-[11px]", STATUS_CLASS[status])}>
                      {statusLabel}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {fone ? <span className="tabular-nums">{formatPhone(fone)}</span> : null}
                    {numProcs > 0 && <span>{numProcs} processo(s)</span>}
                    {t && t.abertas > 0 && (
                      <span className={t.atrasadas > 0 ? "text-destructive" : undefined}>
                        {t.abertas} tarefa(s){t.atrasadas > 0 ? `, ${t.atrasadas} atrasada(s)` : ""}
                      </span>
                    )}
                  </div>
                  {faltas.length > 0 && (
                    <p className="mt-1 text-xs text-warning">Falta: {faltas.join(", ")}</p>
                  )}
                </div>
                {wpp && (
                  <a
                    href={wpp}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-success/10 text-success shrink-0"
                    title="Abrir WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40 border-b">
                <TableHead className="h-11"><SortHeader k="nome">Cliente</SortHeader></TableHead>
                <TableHead className="h-11"><SortHeader k="cpf_cnpj">CPF/CNPJ</SortHeader></TableHead>
                <TableHead className="h-11">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contato</span>
                </TableHead>
                <TableHead className="h-11">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Processos</span>
                </TableHead>
                <TableHead className="h-11">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tarefas</span>
                </TableHead>
                <TableHead className="h-11"><SortHeader k="status">Status</SortHeader></TableHead>
                <TableHead className="h-11"><SortHeader k="criado_em">Cadastro</SortHeader></TableHead>
                <TableHead className="h-11 text-right">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16">
                    <Users className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="text-sm font-medium text-muted-foreground">Nenhum cliente encontrado</p>
                    <p className="text-xs text-muted-foreground/70 mt-1">
                      Ajuste os filtros ou cadastre um novo cliente.
                    </p>
                  </TableCell>
                </TableRow>
              ) : paginated.map((c, idx) => {
                const status = c.status ?? (c.ativo ? "ativo" : "inativo");
                const statusLabel = STATUS_OPTS.find((s) => s.v === status)?.l ?? status;
                const aniversariaHoje = !!c.nascimento && diasAteAniversario(c.nascimento) === 0;
                const fone = c.whatsapp || c.telefones?.[0];
                const wpp = whatsappLink(fone);
                const numProcs = contagemProcessos[c.id] ?? 0;
                const dataCadastro = new Date(c.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

                return (
                  <TableRow
                    key={c.id}
                    className={cn(
                      "group cursor-pointer transition-colors border-b last:border-b-0",
                      "hover:bg-muted/40",
                      idx % 2 === 1 && "bg-muted/10",
                    )}
                    onClick={() => navigate(`/clientes/${c.id}`)}
                  >
                    <TableCell className="py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-navy to-navy/80 flex items-center justify-center shrink-0 ring-2 ring-background shadow-sm">
                          <span className="text-xs font-display font-semibold text-white">{iniciais(c.nome)}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium truncate">{c.nome}</span>
                            {aniversariaHoje && (
                              <span title="Aniversariante hoje">
                                <Cake className="w-3.5 h-3.5 text-gold shrink-0" />
                              </span>
                            )}
                          </div>
                          {c.email && (
                            <p className="text-xs text-muted-foreground truncate">{c.email}</p>
                          )}
                          {soIncompletos && faltasNoCadastro(c).length > 0 && (
                            <p className="text-xs text-warning truncate">Falta: {faltasNoCadastro(c).join(", ")}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {c.cpf_cnpj ? formatCpfCnpj(c.cpf_cnpj) : <span className="opacity-40">—</span>}
                    </TableCell>
                    <TableCell className="text-sm">
                      {fone ? (
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums whitespace-nowrap">{formatPhone(fone)}</span>
                          {wpp && (
                            <a
                              href={wpp}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success/10 text-success hover:bg-success/20 transition-colors"
                              title="Abrir WhatsApp"
                            >
                              <MessageCircle className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {loadingResumo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                      ) : numProcs > 0 ? (
                        <Badge variant="secondary" className="font-mono tabular-nums">
                          {numProcs}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground/40 text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        if (loadingResumo) {
                          return <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />;
                        }
                        const t = tarefasPorCliente[c.id];
                        if (!t || t.abertas === 0) {
                          return <span className="text-muted-foreground/40 text-xs">—</span>;
                        }
                        const cls = t.atrasadas > 0
                          ? "bg-destructive/15 text-destructive border-destructive/30"
                          : "bg-warning/15 text-warning border-warning/30";
                        const Icon = t.atrasadas > 0 ? AlertTriangle : ListChecks;
                        const titulo = t.atrasadas > 0
                          ? `${t.abertas} aberta(s) · ${t.atrasadas} atrasada(s)`
                          : `${t.abertas} aberta(s)`;
                        return (
                          <Badge variant="outline" className={cn("font-mono tabular-nums gap-1", cls)} title={titulo}>
                            <Icon className="w-3 h-3" />
                            {t.abertas}
                          </Badge>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-medium", STATUS_CLASS[status])}>
                        {statusLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {dataCadastro}
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                        <Button size="icon" variant="ghost" className="h-8 w-8" asChild title="Ver detalhes">
                          <Link to={`/clientes/${c.id}`}><Eye className="w-4 h-4" /></Link>
                        </Button>
                        {hasPermission("clientes", "editar") && (
                          <Button size="icon" variant="ghost" className="h-8 w-8" asChild title="Editar">
                            <Link to={`/clientes/${c.id}/editar`}><Pencil className="w-4 h-4" /></Link>
                          </Button>
                        )}
                        {hasPermission("clientes", "excluir") && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeleteId(c.id)}
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {!loading && filtered.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>
                Mostrando <span className="font-medium text-foreground tabular-nums">{startIdx + 1}</span>
                {"–"}
                <span className="font-medium text-foreground tabular-nums">{endIdx}</span>{" "}
                de <span className="font-medium text-foreground tabular-nums">{filtered.length}</span>
              </span>
              <span className="hidden sm:inline">·</span>
              <div className="flex items-center gap-1.5">
                <span className="hidden sm:inline">Por página:</span>
                <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                  <SelectTrigger className="h-7 w-[68px] text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setPage(1)}
                disabled={currentPage === 1}
                title="Primeira página"
              >
                <ChevronsLeft className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="px-2 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                Página <span className="font-medium text-foreground">{currentPage}</span> de{" "}
                <span className="font-medium text-foreground">{totalPages}</span>
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                title="Próxima página"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setPage(totalPages)}
                disabled={currentPage === totalPages}
                title="Última página"
              >
                <ChevronsRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              {!vinculos
                ? "Conferindo o que está ligado a este cliente…"
                : temVinculos
                  ? `Este cliente tem ${vinculos.processos} processo(s), ${vinculos.pecas} peça(s) e ${vinculos.documentos} documento(s). Excluir apagaria as peças e os documentos junto. Para tirá-lo da lista sem perder nada, abra a ficha e use Inativar.`
                  : "Este cliente não tem processos, peças nem documentos. A exclusão não pode ser desfeita."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={!vinculos || temVinculos}
              className="bg-destructive text-destructive-foreground"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
