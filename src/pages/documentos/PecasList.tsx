import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/layout/PageHeader";
import { Plus, Search, FileSignature, Library } from "lucide-react";
import { CATEGORIAS_LABEL, DocPeca, DocPecaStatus, STATUS_COR, STATUS_LABEL } from "./types";
import { toast } from "@/hooks/use-toast";
import { formatCNJ, formatDate } from "@/lib/format";

const semAcento = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

interface PecaComRel extends DocPeca {
  cliente?: { nome: string } | null;
  processo?: { numero_cnj: string | null; numero_cnj_limpo: string | null } | null;
}

export default function PecasList() {
  const { hasPermission } = useAuth();
  const podeCriar = hasPermission("documentos", "criar");

  const [pecas, setPecas] = useState<PecaComRel[]>([]);
  const [params, setParams] = useSearchParams();
  const busca = params.get("q") ?? "";
  const filtroStatus = params.get("status") ?? "todos";
  const filtroCategoria = params.get("categoria") ?? "todas";
  const clienteFiltro = params.get("cliente_id");
  const [carregando, setCarregando] = useState(true);

  // Filtros ficam no endereço: voltar da peça devolve a lista como estava.
  const mudarFiltro = (chave: string, valor: string, padrao: string) => {
    setParams(
      (atual) => {
        const novo = new URLSearchParams(atual);
        if (!valor || valor === padrao) novo.delete(chave);
        else novo.set(chave, valor);
        return novo;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    (async () => {
      let q = supabase
        .from("doc_pecas")
        .select(
          "id, titulo, categoria, status, versao_atual, atualizado_em, cliente_id, processo_id, cliente:clientes(nome), processo:processos(numero_cnj, numero_cnj_limpo)",
        )
        .order("atualizado_em", { ascending: false })
        .limit(1000);
      if (clienteFiltro) q = q.eq("cliente_id", clienteFiltro);
      const { data, error } = await q;
      if (error) {
        toast({ title: "Erro ao carregar peças", description: error.message, variant: "destructive" });
      } else {
        setPecas((data ?? []) as unknown as PecaComRel[]);
      }
      setCarregando(false);
    })();
  }, [clienteFiltro]);

  const filtradas = useMemo(() => {
    const termo = semAcento(busca.trim());
    const termoNum = busca.replace(/\D/g, "");
    return pecas.filter((p) => {
      if (filtroStatus !== "todos" && p.status !== filtroStatus) return false;
      if (filtroCategoria !== "todas" && p.categoria !== filtroCategoria) return false;
      if (termo) {
        const t = semAcento(`${p.titulo} ${p.cliente?.nome ?? ""} ${p.processo?.numero_cnj ?? ""}`);
        const casaNumero = termoNum.length >= 4 && (p.processo?.numero_cnj_limpo ?? "").includes(termoNum);
        if (!t.includes(termo) && !casaNumero) return false;
      }
      return true;
    });
  }, [pecas, busca, filtroStatus, filtroCategoria]);

  const filtrando = !!busca || filtroStatus !== "todos" || filtroCategoria !== "todas";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produção Jurídica"
        description="Petições, contratos e documentos elaborados a partir dos modelos"
      >
        <Button asChild variant="outline">
          <Link to="/documentos/modelos">
            <Library className="w-4 h-4 mr-2" /> Modelos
          </Link>
        </Button>
        {podeCriar && (
          <Button asChild>
            <Link to={clienteFiltro ? `/documentos/pecas/novo?cliente_id=${clienteFiltro}` : "/documentos/pecas/novo"}>
              <Plus className="w-4 h-4 mr-2" /> Nova peça
            </Link>
          </Button>
        )}
      </PageHeader>

      {clienteFiltro && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            Mostrando só as peças de {pecas[0]?.cliente?.nome ?? "um cliente"}.
          </span>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => mudarFiltro("cliente_id", "", "")}>
            Ver todas
          </Button>
        </div>
      )}

      <Card className="p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por título, cliente ou nº do processo..."
            className="pl-9"
            value={busca}
            onChange={(e) => mudarFiltro("q", e.target.value, "")}
          />
        </div>
        <Select value={filtroCategoria} onValueChange={(v) => mudarFiltro("categoria", v, "todas")}>
          <SelectTrigger className="md:w-52"><SelectValue placeholder="Tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todos os tipos</SelectItem>
            {Object.entries(CATEGORIAS_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filtroStatus} onValueChange={(v) => mudarFiltro("status", v, "todos")}>
          <SelectTrigger className="md:w-48"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {Object.entries(STATUS_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        {filtrando && (
          <Button variant="ghost" onClick={() => setParams(clienteFiltro ? { cliente_id: clienteFiltro } : {}, { replace: true })}>
            Limpar
          </Button>
        )}
      </Card>

      {!carregando && pecas.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {filtradas.length === pecas.length
            ? `${pecas.length} ${pecas.length === 1 ? "peça" : "peças"}`
            : `${filtradas.length} de ${pecas.length} peças`}
        </p>
      )}

      {carregando ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : filtradas.length === 0 ? (
        <Card className="p-12 text-center">
          <FileSignature className="w-12 h-12 mx-auto text-muted-foreground/40" />
          <p className="mt-3 text-muted-foreground">
            {pecas.length === 0 ? "Nenhuma peça produzida ainda." : "Nenhuma peça corresponde aos filtros."}
          </p>
          {podeCriar && pecas.length === 0 && (
            <Button asChild className="mt-4">
              <Link to="/documentos/pecas/novo"><Plus className="w-4 h-4 mr-2" /> Criar primeira peça</Link>
            </Button>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y">
            {filtradas.map((p) => (
              <Link
                key={p.id}
                to={`/documentos/pecas/${p.id}`}
                className="grid grid-cols-12 gap-3 p-4 hover:bg-muted/40 transition-colors"
              >
                <div className="col-span-12 md:col-span-5 min-w-0">
                  <div className="font-medium truncate">{p.titulo}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {p.cliente?.nome ?? "—"} · {CATEGORIAS_LABEL[p.categoria]}
                  </div>
                </div>
                <div className="col-span-6 md:col-span-3 text-sm text-muted-foreground truncate self-center font-mono">
                  {formatCNJ(p.processo?.numero_cnj ?? p.processo?.numero_cnj_limpo ?? "") || "—"}
                </div>
                <div className="col-span-3 md:col-span-2 self-center">
                  <Badge className={STATUS_COR[p.status as DocPecaStatus]} variant="outline">
                    {STATUS_LABEL[p.status as DocPecaStatus]}
                  </Badge>
                </div>
                <div className="col-span-3 md:col-span-2 text-xs text-muted-foreground self-center text-right">
                  v{p.versao_atual} · {formatDate(p.atualizado_em)}
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
